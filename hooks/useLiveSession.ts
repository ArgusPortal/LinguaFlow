import { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { base64ToArrayBuffer, decodeAudioData, createPCM16Blob } from '../utils/audioUtils';
import { TranscriptMessage } from '../types';

interface UseLiveSessionProps {
  apiKey: string;
  voiceName: string;
  systemInstruction: string;
  onTranscriptUpdate: (message: TranscriptMessage) => void;
}

export const useLiveSession = ({ apiKey, voiceName, systemInstruction, onTranscriptUpdate }: UseLiveSessionProps) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Audio Contexts
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  
  // Nodes & Streams
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Session & Playback
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const currentSessionRef = useRef<any>(null);

  // Transcripts State tracking (mutable to avoid closure staleness in callbacks)
  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');

  const connect = useCallback(async () => {
    if (!apiKey) {
      setError('API Key is missing');
      return;
    }

    try {
      setIsConnecting(true);
      setError(null);

      // 1. Initialize Audio Contexts
      // Input: 16kHz required by Gemini
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      // Output: 24kHz returned by Gemini
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      // 2. Setup Output Chain (Gain -> Analyser -> Destination)
      const outputCtx = outputAudioContextRef.current;
      outputGainRef.current = outputCtx.createGain();
      outputAnalyserRef.current = outputCtx.createAnalyser();
      outputAnalyserRef.current.fftSize = 512;
      outputAnalyserRef.current.smoothingTimeConstant = 0.1; // Responsive visualizer
      
      outputGainRef.current.connect(outputAnalyserRef.current);
      outputAnalyserRef.current.connect(outputCtx.destination);

      // 3. Get Microphone Access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // 4. Initialize Gemini Client
      const ai = new GoogleGenAI({ apiKey });
      
      // 5. Connect to Live API
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          systemInstruction: systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {}
        },
        callbacks: {
          onopen: () => {
            console.log('Session opened');
            setIsConnected(true);
            setIsConnecting(false);

            // Start Input Streaming
            if (!inputAudioContextRef.current || !streamRef.current) return;
            
            const inputCtx = inputAudioContextRef.current;
            const source = inputCtx.createMediaStreamSource(streamRef.current);
            const inputAnalyser = inputCtx.createAnalyser();
            inputAnalyser.fftSize = 256;
            inputSourceRef.current = source;
            inputAnalyserRef.current = inputAnalyser;

            // Use ScriptProcessor for raw PCM access (as per SDK guide)
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPCM16Blob(inputData);
              
              // Send to Gemini
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(inputAnalyser);
            inputAnalyser.connect(processor);
            processor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // 1. Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              try {
                const audioBuffer = await decodeAudioData(
                  base64ToArrayBuffer(base64Audio),
                  ctx,
                  24000,
                  1
                );
                
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputGainRef.current!); // Connect to our gain/analyser chain
                
                source.addEventListener('ended', () => {
                  audioSourcesRef.current.delete(source);
                });

                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                audioSourcesRef.current.add(source);
              } catch (err) {
                console.error("Error decoding audio", err);
              }
            }

            // 2. Handle Transcriptions
            const serverContent = message.serverContent;
            if (serverContent) {
                if (serverContent.modelTurn?.parts?.[0]?.text) {
                     // Occasionally text comes directly in parts if modality is mixed (less common in audio-only but possible)
                }
                
                if (serverContent.outputTranscription) {
                    currentOutputTranscriptionRef.current += serverContent.outputTranscription.text;
                } else if (serverContent.inputTranscription) {
                    currentInputTranscriptionRef.current += serverContent.inputTranscription.text;
                }

                if (serverContent.turnComplete) {
                    if (currentInputTranscriptionRef.current.trim()) {
                         onTranscriptUpdate({
                             id: Date.now().toString() + '_user',
                             source: 'user',
                             text: currentInputTranscriptionRef.current.trim(),
                             timestamp: Date.now(),
                             isFinal: true
                         });
                         currentInputTranscriptionRef.current = '';
                    }
                    
                    if (currentOutputTranscriptionRef.current.trim()) {
                        onTranscriptUpdate({
                             id: Date.now().toString() + '_ai',
                             source: 'ai',
                             text: currentOutputTranscriptionRef.current.trim(),
                             timestamp: Date.now(),
                             isFinal: true
                         });
                         currentOutputTranscriptionRef.current = '';
                    }
                }
            }

            // 3. Handle Interruption
            if (serverContent?.interrupted) {
              audioSourcesRef.current.forEach(source => {
                 try { source.stop(); } catch(e) {}
              });
              audioSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              currentOutputTranscriptionRef.current = ''; // Clear interrupted speech text
            }
          },
          onclose: () => {
            console.log('Session closed');
            setIsConnected(false);
          },
          onerror: (err) => {
            console.error('Session error:', err);
            setError(err instanceof Error ? err.message : 'Unknown error');
            setIsConnected(false);
            setIsConnecting(false);
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;
      // Store the resolved session for cleanup if needed
      sessionPromise.then(sess => {
          currentSessionRef.current = sess;
      });

    } catch (err) {
      console.error("Connection failed", err);
      setError("Failed to connect to Gemini Live API");
      setIsConnecting(false);
    }
  }, [apiKey, voiceName, systemInstruction, onTranscriptUpdate]);

  const disconnect = useCallback(async () => {
    // Close session
    if (currentSessionRef.current) {
        // The SDK doesn't always expose a direct close() on the session object in all versions, 
        // but usually we stop sending data and close the audio contexts. 
        // If `close()` exists, call it.
        try {
            (currentSessionRef.current as any).close(); 
        } catch(e) { console.warn("Could not close session object", e)}
    }

    // Stop Microphone
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Stop Audio Processing
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    
    if (inputSourceRef.current) {
        inputSourceRef.current.disconnect();
        inputSourceRef.current = null;
    }

    // Stop Output
    audioSourcesRef.current.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    audioSourcesRef.current.clear();

    // Close Contexts
    if (inputAudioContextRef.current) {
      await inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      await outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    setIsConnected(false);
    setIsConnecting(false);
    nextStartTimeRef.current = 0;
    
    // Reset Transcripts buffer
    currentInputTranscriptionRef.current = '';
    currentOutputTranscriptionRef.current = '';

  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    connect,
    disconnect,
    isConnected,
    isConnecting,
    error,
    inputAnalyser: inputAnalyserRef.current,
    outputAnalyser: outputAnalyserRef.current,
  };
};
