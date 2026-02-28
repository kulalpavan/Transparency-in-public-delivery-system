"use client";

import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, Loader2, MessageSquare, Volume2, AlertCircle, Info, Play } from "lucide-react";

interface VoiceWidgetProps {
  onTranscription?: (text: string) => void;
  onResponse?: (response: any) => void;
  language?: "hi" | "en";
}

export default function VoiceInteractionWidget({
  onTranscription,
  onResponse,
  language = "hi",
}: VoiceWidgetProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcribedText, setTranscribedText] = useState("");
  const [responseText, setResponseText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isProcessingRef = useRef(false);
  const recordingSessionRef = useRef(0);

  const startRecording = async () => {
    try {
      // Cancel any ongoing processing from previous session
      recordingSessionRef.current += 1;
      const currentSession = recordingSessionRef.current;
      
      // Clear previous results
      setTranscribedText("");
      setResponseText("");
      setError(null);
      setIsProcessing(false);
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        // Use the captured currentSession from when recording started, not the current value
        await processAudio(audioBlob, currentSession);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setError(null);
    } catch (err: any) {
      setError("Microphone access denied. Please enable microphone permissions.");
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      try {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
      } catch (err) {
        console.error("Error stopping recording:", err);
        setIsRecording(false);
        setError("Failed to stop recording. Please try again.");
      }
    }
  };

  const processAudio = async (audioBlob: Blob, sessionId: number) => {
    // Check if this is still the current session
    if (sessionId !== recordingSessionRef.current) {
      console.log("Processing cancelled - new recording started");
      return;
    }
    
    setIsProcessing(true);
    setError(null);

    try {
      // Check if audio blob has content
      if (audioBlob.size < 1000) {
        throw new Error("No speech detected. Please speak clearly and try again.");
      }

      // Convert blob to base64 or FormData
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");
      formData.append("language", language);

      // Send to speech-to-text API (AI Engine on port 8001)
      const AI_ENGINE_URL = process.env.NEXT_PUBLIC_AI_ENGINE_URL || 'http://localhost:8001';
      const sttResponse = await fetch(`${AI_ENGINE_URL}/api/voice/speech-to-text`, {
        method: "POST",
        body: formData,
      });

      if (!sttResponse.ok) {
        const errorData = await sttResponse.json().catch(() => ({ detail: "Speech-to-text conversion failed" }));
        throw new Error(errorData.detail || errorData.note || "Could not recognize speech. Please try again.");
      }

      const sttData = await sttResponse.json();
      const transcribed = sttData.transcribed_text;
      
      // Check if session is still valid before updating state
      if (sessionId !== recordingSessionRef.current) {
        console.log("Session changed during transcription");
        return;
      }
      
      if (!transcribed || transcribed.includes("[Transcription requires") || transcribed.length < 2) {
        throw new Error("Could not recognize speech. Please speak clearly and try again.");
      }
      
      setTranscribedText(transcribed);

      if (onTranscription) {
        onTranscription(transcribed);
      }

      // Get AI response for the query
      const queryResponse = await fetch("/api/ai/query-schemes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: transcribed,
          language: language,
          citizen_profile: {},
        }),
      });

      if (!queryResponse.ok) {
        throw new Error("Failed to get AI response");
      }

      const queryData = await queryResponse.json();
      const response = queryData.answer || queryData.response_text || "";
      
      // Check if session is still valid before updating state
      if (sessionId !== recordingSessionRef.current) {
        console.log("Session changed during query");
        return;
      }
      
      setResponseText(response);

      if (onResponse) {
        onResponse(queryData);
      }

      // Convert response to speech
      await playTextAsSpeech(response);
    } catch (err: any) {
      // Only set error if this is still the current session
      if (sessionId === recordingSessionRef.current) {
        setError(err.message);
        console.error(err);
      }
    } finally {
      // Only update processing state if this is still the current session
      if (sessionId === recordingSessionRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const playTextAsSpeech = async (text: string) => {
    try {
      const AI_ENGINE_URL = process.env.NEXT_PUBLIC_AI_ENGINE_URL || 'http://localhost:8001';
      const ttsResponse = await fetch(`${AI_ENGINE_URL}/api/voice/text-to-speech`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text,
          language: language,
          voice: "female",
        }),
      });

      if (!ttsResponse.ok) {
        const errorData = await ttsResponse.json().catch(() => ({}));
        console.warn("TTS failed:", errorData);
        // Don't throw - text is still displayed
        return;
      }

      const audioBlob = await ttsResponse.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      if (audioRef.current) {
        audioRef.current.pause();
      }

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onplay = () => setIsPlayingAudio(true);
      audio.onended = () => setIsPlayingAudio(false);
      audio.onerror = () => {
        setIsPlayingAudio(false);
        setError("Audio playback failed");
      };

      await audio.play();
    } catch (err: any) {
      console.error("TTS error:", err);
      // Don't show error to user, text is still displayed
    }
  };

  const replayAudio = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-8"
    >
      <div className="space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/30 mx-auto mb-4">
            <Mic className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-2xl font-bold text-neutral-900 mb-2">
            Voice Interaction
          </h3>
          <p className="text-sm text-neutral-600">
            {language === "hi" ? "हिंदी में बोलें" : "Speak in English"} • For
            users with limited literacy
          </p>
        </div>

        {/* Recording Button */}
        <div className="flex flex-col items-center justify-center py-4">
          <div className="relative">
            {isRecording && (
              <motion.div 
                initial={{ scale: 1, opacity: 0.5 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="absolute inset-0 bg-red-500 rounded-full"
              />
            )}
            <button
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing}
              className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 z-10 ${
                isRecording
                  ? "bg-red-500 hover:bg-red-600 shadow-lg"
                  : "bg-primary/10 hover:bg-primary/20 border-2 border-primary shadow-md"
              } ${
                isProcessing ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              {isProcessing ? (
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
              ) : isRecording ? (
                <Square className="w-10 h-10 text-white fill-current" />
              ) : (
                <Mic className="w-10 h-10 text-primary" />
              )}
            </button>
          </div>

          <p className="mt-6 text-sm font-semibold text-neutral-700 tracking-wide">
            {isRecording
              ? <span className="text-red-600 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" /> Recording... (Tap to stop)</span>
              : isProcessing
              ? <span className="text-primary flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Processing...</span>
              : "Tap to speak your query"}
          </p>
        </div>

        <AnimatePresence>
          {/* Transcribed Text */}
          {transcribedText && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-neutral-50 rounded-lg p-5 border border-neutral-200"
            >
              <h4 className="text-sm font-semibold text-neutral-600 mb-3 flex items-center gap-2 uppercase tracking-wider">
                <MessageSquare className="w-4 h-4" /> You said:
              </h4>
              <p className="text-neutral-900 text-lg leading-relaxed">{transcribedText}</p>
            </motion.div>
          )}

          {/* Response */}
          {responseText && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-primary/10 rounded-lg p-5 border border-primary/30"
            >
              <div className="flex justify-between items-start mb-4">
                <h4 className="text-sm font-semibold text-primary mb-2 flex items-center gap-2 uppercase tracking-wider">
                  <Volume2 className="w-4 h-4" /> Response:
                </h4>
                {audioRef.current && (
                  <button
                    onClick={replayAudio}
                    disabled={isPlayingAudio}
                    className="text-xs bg-primary/20 text-primary border border-primary/30 px-4 py-2 rounded-full hover:bg-primary/30 disabled:opacity-50 transition-colors flex items-center gap-2 font-semibold"
                  >
                    {isPlayingAudio ? (
                      <><Volume2 className="w-3 h-3 animate-pulse" /> Playing...</>
                    ) : (
                      <><Play className="w-3 h-3" /> Replay Audio</>
                    )}
                  </button>
                )}
              </div>
              <div className="prose max-w-none">
                <p className="text-neutral-900 whitespace-pre-wrap leading-relaxed text-lg">
                  {responseText}
                </p>
              </div>
            </motion.div>
          )}

          {/* Error */}
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="bg-red-50 border border-red-300 rounded-lg p-4 flex items-center gap-3"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Instructions */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
          <h4 className="font-semibold text-blue-700 text-sm mb-3 flex items-center gap-2">
            <Info className="w-4 h-4" /> How to use:
          </h4>
          <ul className="text-sm text-blue-700 space-y-2 list-disc list-inside">
            <li>Tap the microphone button and speak your query</li>
            <li>Speak clearly in {language === "hi" ? "Hindi" : "English"}</li>
            <li>Ask about schemes, eligibility, or application status</li>
            <li>The response will be played as audio automatically</li>
          </ul>
        </div>

        {/* Audio element (hidden) */}
        <audio ref={audioRef} className="hidden" />
      </div>
    </motion.div>
  );
}
