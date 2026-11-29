
import React from "react";
import { motion } from "framer-motion";
import { Clock, Crown, Lock, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export interface Room {
  id: string;
  name: string;
  players: number;
  maxPlayers: number;
  status: "waiting" | "starting" | "in-progress" | "finished";
  subject: string;
  createdBy?: string;
  difficulty?: string;
  gameMode?: string;
  hasPassword?: boolean;
}

interface RoomCardProps {
  room: Room;
  onJoin: (room: Room) => void;
}

const subjectTone = (subject: string): string => {
  switch (subject.toLowerCase()) {
    case "math":
    case "mathematics":
      return "border-sky-300/20 bg-sky-300/10 text-sky-100";
    case "science":
      return "border-emerald-300/20 bg-emerald-300/10 text-emerald-100";
    case "english":
      return "border-amber-300/20 bg-amber-300/10 text-amber-100";
    case "mixed":
      return "border-violet-300/20 bg-violet-300/10 text-violet-100";
    default:
      return "border-white/10 bg-white/5 text-white/75";
  }
};

const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin }) => {
  const full = room.players >= room.maxPlayers;
  const joinable = room.status === "waiting" && !full;
  const statusLabel = room.status === "starting" ? "Starting" : room.status === "in-progress" ? "In progress" : full ? "Full" : "Open";

  return (
    <motion.article whileHover={{ y: -2 }} className="h-full">
      <Card className="relative flex h-full flex-col overflow-hidden border-emerald-100/10 bg-[#0d2118] text-emerald-50 shadow-lg shadow-black/20 transition-colors hover:border-emerald-200/25">
        <div className="h-1 bg-gradient-to-r from-emerald-400 via-emerald-300/60 to-amber-300" />
        <div className="flex flex-1 flex-col gap-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold tracking-tight">{room.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-50/55">
                <Crown className="h-3 w-3 text-amber-300" /> Hosted by {room.createdBy || "Player"}
              </p>
            </div>
            <Badge className={`shrink-0 border ${joinable ? "border-emerald-300/25 bg-emerald-400/10 text-emerald-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100"}`}>
              {room.status === "starting" && <Clock className="mr-1 h-3 w-3" />}
              {statusLabel}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className={`border ${subjectTone(room.subject)}`}>{room.subject}</Badge>
            {room.difficulty && <Badge variant="outline" className="border-white/10 text-emerald-50/70">{room.difficulty}</Badge>}
            {room.gameMode && <Badge variant="outline" className="border-white/10 text-emerald-50/70">{room.gameMode}</Badge>}
            {room.hasPassword && <Badge variant="outline" className="gap-1 border-amber-200/20 text-amber-100"><Lock className="h-3 w-3" /> Private</Badge>}
          </div>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold"><Users className="h-4 w-4 text-emerald-300" /> {room.players}/{room.maxPlayers} players</div>
              <p className="mt-0.5 text-xs text-emerald-50/50">{Math.max(0, room.maxPlayers - room.players)} {room.maxPlayers - room.players === 1 ? "seat" : "seats"} open</p>
            </div>
            <Button onClick={() => onJoin(room)} disabled={!joinable} className="shrink-0 bg-emerald-400 font-semibold text-[#082016] hover:bg-emerald-300 disabled:bg-white/10 disabled:text-white/45">
              {room.status === "starting" ? "Starting…" : room.status === "in-progress" ? "In progress" : full ? "Room full" : "Join room"}
            </Button>
          </div>
        </div>
      </Card>
    </motion.article>
  );
};

export default RoomCard;
