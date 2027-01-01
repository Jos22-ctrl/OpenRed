export type Category = "vida" | "sociedad" | "relaciones" | "trabajo" | "tecnologia" | "otro";
export type Mood = "honesta" | "duda" | "desahogo" | "idea" | "gratitud";
export type Reaction = "support" | "relate" | "care";

export type Opinion = {
  id: string;
  text: string;
  category: Category;
  mood: Mood;
  createdAt: number;
  support: number;
  relate: number;
  care: number;
  mine: boolean;
  userReaction: Reaction | null;
  userId?: string | null;
};

export type OpinionRow = {
  id: string;
  user_id?: string | null;
  text: string;
  category: Category;
  mood: Mood;
  support_count: number;
  relate_count: number;
  care_count: number;
  created_at: string;
};

export type AuthUser = {
  id: string;
  username: string;
};

export type PollOption = { label: string; votes: number };
export type Poll = {
  id: string;
  question: string;
  options: PollOption[];
  createdAt: number;
  mine: boolean;
  userVote?: number | null;
  userId?: string | null;
};
export type PollRow = {
  id: string;
  user_id?: string | null;
  question: string;
  options: PollOption[];
  created_at: string;
};

