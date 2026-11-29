import type { Metadata } from "next";
import { VoiceAssistant } from "@/components/voice/VoiceAssistant";

export const metadata: Metadata = { title: "Report by voice · CivicSuno" };

export default function VoicePage() {
  return <VoiceAssistant />;
}
