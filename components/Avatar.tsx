"use client";

import { motion } from "motion/react";

interface AvatarProps {
  avatarString?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

export default function Avatar({ avatarString = "0", size = "md", className = "" }: AvatarProps) {
  const safeAvatarString = avatarString || "0";
  const index = parseInt(safeAvatarString, 10) || 0;
  const validIndex = Math.max(0, Math.min(14, index));
  
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-20 h-20",
    xl: "w-32 h-32"
  };

  const isPremium = validIndex >= 9;
  const localIndex = isPremium ? validIndex - 9 : validIndex;

  const col = localIndex % 3;
  const row = Math.floor(localIndex / 3);
  
  const positions = ["5%", "50%", "95%"];
  const xPos = positions[col];
  const yPos = isPremium ? (row === 0 ? "5%" : "95%") : positions[row];

  const bgImage = isPremium ? "url('/premium-avatars.jpg')" : "url('/avatars.png')";
  const bgSize = isPremium ? "380% 250%" : "380% 380%";

  return (
    <div 
      className={`relative flex items-center justify-center rounded-2xl shadow-inner overflow-hidden bg-brand-cream ${sizeClasses[size]} ${className}`}
    >
      <div 
        className="absolute inset-0 w-full h-full"
        style={{
          backgroundImage: bgImage,
          backgroundSize: bgSize,
          backgroundPosition: `${xPos} ${yPos}`,
          backgroundRepeat: "no-repeat"
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent pointer-events-none" />
    </div>
  );
}
