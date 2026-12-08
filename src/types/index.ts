export type UserRole = "admin" | "member";

export type PostTag =
  | ""
  | "ThôngBáoCậpNhật"
  | "ThôngBáoBảoTrì"
  | "SinhNhật"
  | string;

export type ReactionType = "heart" | "fire" | "party" | "laugh";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  jobTitle: string;
  birthday: string;
  hideBirthYear?: boolean;
  bio: string;
  isVerified?: boolean;
  isOnline?: boolean;
  createdAt?: string;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface PostReaction {
  userId: string;
  emoji: ReactionType;
}

export interface Post {
  id: string;
  authorId: string;
  content: string;
  tag: PostTag;
  images: string[];
  isPinned?: boolean;
  isBirthdayPost?: boolean;
  birthdayUserId?: string;
  birthdayVideoUrl?: string;
  reactions: PostReaction[];
  comments: PostComment[];
  createdAt: string;
}

export interface ChatChannel {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface PrivateChatGroup {
  id: string;
  name: string;
  createdBy: string;
  memberIds: string[];
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  /** 'channel:<slug>', 'group:<id>' hoặc 'dm:<minId>:<maxId>' */
  roomKey: string;
  senderId: string;
  content: string;
  imageUrl?: string;
  createdAt: string;
}

export interface BirthdayWish {
  id: string;
  targetUserId: string;
  authorId: string;
  year: number;
  message: string;
  createdAt: string;
}

export interface StoryItem {
  id: string;
  authorId: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption: string;
  createdAt: string;
  expiresAt: string;
}

export type MusicPlayMode = "sequential" | "repeat_one" | "stop_after_one";

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  coverUrl: string;
  durationSec: number;
  uploadedBy: string | null;
  createdAt: string;
}

export type SupportTicketStatus = "open" | "in_progress" | "resolved";

export interface SupportTicket {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderJobTitle: string;
  senderEmail: string;
  category: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string;
  repliedBy: string | null;
  repliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  type: "birthday" | "comment" | "reaction" | "chat" | "system";
  title: string;
  body: string;
  targetTab?: NavTab;
  targetUserId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface OracleProfile {
  userId: string;
  chronotype: string;
  workStyle: string;
  corePriority: string;
  energyTrait: string;
  updatedAt: string;
}

export interface OracleQuestion {
  id: string;
  pillar: string;
  question: string;
  options: string[];
}

export interface DailyFortune {
  hexagramNumber: number;
  hexagramName: string;
  luckTier: string;
  poem: string;
  wishTopic?: string;
  chopsticks?: Array<"Dương" | "Âm">;
  castTimeSign?: string;
  wishReading?: string;
  researchInsight: string;
  workFortune: string;
  connectionFortune: string;
  luckyScore: number;
  goldenHour: string;
  luckyColor: string;
  microAction: string;
}

export interface TalismanScrollData {
  scrollTitle: string;
  luckRank: string;
  hexagramLines: Array<0 | 1>; // 6 hào âm (0) / dương (1)
  coins: Array<"Ngửa" | "Sấp">; // 3 đồng xu cổ
  wishFocus: string;
  poem: string;
  masterVerdict: string;
  timeHint: string;
  sealText: string;
}

export interface SeerMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  waitLine?: string | null;
  talisman?: TalismanScrollData | null;
  createdAt: string;
}

export interface AiChatSession {
  id: string;
  title: string;
  sessionDate: string; // YYYY-MM-DD (UTC+7)
  messageCount: number;
  preview: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatMessageItem {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface HanoiHourlyPoint {
  timeLabel: string;
  temp: number;
  weatherCode: number;
  rainChance: number;
}

export interface HanoiEnvironmentData {
  city: string;
  districtHint: string;
  updatedAt: string;
  source: "live" | "cache" | "fallback";
  weather: {
    temp: number;
    feelsLike: number;
    tempMin: number;
    tempMax: number;
    humidity: number;
    windKmh: number;
    cloudCover: number;
    uvIndex: number;
    precipitation: number;
    weatherCode: number;
    conditionLabel: string;
    skyTheme: "sunny" | "partly_cloudy" | "cloudy" | "rainy" | "storm" | "night";
    isDay: boolean;
  };
  air: {
    aqi: number;
    levelKey: "good" | "moderate" | "sensitive" | "unhealthy" | "very_unhealthy";
    levelLabel: string;
    advice: string;
    pm25: number;
    pm10: number;
    no2: number;
    o3: number;
    co: number;
  };
  hourly: HanoiHourlyPoint[];
}

export interface TarotDrawnCard {
  arcanaId: number;
  roman: string;
  nameEn: string;
  nameVi: string;
  element: string;
  motif: string;
  gradientFrom: string;
  gradientTo: string;
  accentHex: string;
  positionKey: "root" | "challenge" | "outcome";
  positionLabel: string;
  isReversed: boolean;
  keywords: string[];
  cardInterpretation: string;
}

export interface TarotReadingSynthesis {
  overview: string;
  deepAdvice: string;
  energyKeyword: string;
  luckyElement: string;
}

export interface TarotFollowupItem {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface TarotDailySession {
  id: string;
  sessionDate: string;
  topic: string;
  cards: TarotDrawnCard[];
  reading: TarotReadingSynthesis;
  followupCount: number;
  maxFollowups: number;
  followups: TarotFollowupItem[];
  createdAt: string;
}

export type NavTab =
  | "feed"
  | "gallery"
  | "chat"
  | "ai"
  | "oracle"
  | "tarot"
  | "seer"
  | "games"
  | "birthdays"
  | "members"
  | "profile"
  | "admin";

export function makeDmRoomKey(userA: string, userB: string): string {
  const [first, second] = [userA, userB].sort();
  return `dm:${first}:${second}`;
}
