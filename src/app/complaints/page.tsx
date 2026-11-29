import type { Metadata } from "next";
import { ComplaintList } from "@/components/complaints/ComplaintList";

export const metadata: Metadata = { title: "My complaints · CivicSuno" };

export default function ComplaintsPage() {
  return <ComplaintList />;
}
