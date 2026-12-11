"use client";

import { useRouter } from "next/navigation";
import { UploadField } from "@/components/admin/upload-field";

export function MediaUploader() {
  const router = useRouter();
  return <UploadField label="Качи файл" accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.pdf,.docx,.xlsx,.pptx,.zip,.vtt" onUploaded={() => router.refresh()} />;
}
