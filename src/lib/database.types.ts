export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      alerts: {
        Row: {
          id: string;
          title: string;
          summary: string;
          tag: string | null;
          risk: string;
          source: string | null;
          created_at: string;
          published: boolean | null;
          country: string;
          locale: string;
          source_url: string | null;
          category: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      config: {
        Row: {
          key: string;
          value: Json;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          scan_kind: string;
          risk_level: string;
          headline: string;
          summary: string;
          reasons: Json;
          input_raw: string;
          created_at: string;
        };
        Insert: {
          scan_kind: string;
          risk_level: string;
          headline: string;
          summary: string;
          reasons: Json;
          input_raw: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
