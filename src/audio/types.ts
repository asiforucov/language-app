export type Accent = 'us' | 'uk';

export interface PlayRequest {
  text: string;
  accent: Accent;
  speed: number;
}

export interface AudioPlayer {
  play(request: PlayRequest): Promise<void>;
  stop(): void;
}
