"use client";
import { useSyncExternalStore } from "react";
import { getComplaints, getServerComplaints, subscribeComplaints } from "@/lib/storage";

export function useComplaints() {
  return useSyncExternalStore(subscribeComplaints, getComplaints, getServerComplaints);
}
