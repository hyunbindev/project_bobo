export type TrackEntry = {
  id: string;
  videoId: string;
  title?: string;
  subtitle?: string;
  thumbnail?: string;
  duration?: number;
};

export type TrackPreview = Omit<TrackEntry, "id">;
