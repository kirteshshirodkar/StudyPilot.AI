
import { Metadata } from "next";
import StudyAssistantPage from "@/components/ai/study-assistant/study-assistant-page";

export const metadata: Metadata = {
  title: "AI Study Buddy | StudyPilot AI",
  description:
    "Your personal AI tutor. Ask questions, understand concepts, and learn smarter.",
};

export default function AIStudyPage() {
  return <StudyAssistantPage />;
}
