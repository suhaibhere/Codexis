import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SpaceBackground } from "../components/space-background";
import "./globals.css";
import "./space-background.css";

export const metadata: Metadata = { title: "Codexis", description: "Local dependency graph workspace" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><SpaceBackground />{children}</body></html>;
}
