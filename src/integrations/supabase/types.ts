export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string
          product_id: string
          qty: number
          user_id: string
        }
        Insert: {
          created_at?: string
          product_id: string
          qty?: number
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          qty?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          image_url: string | null
          name: string
          slug: string
          sort_order: number
          tagline: string | null
        }
        Insert: {
          id?: string
          image_url?: string | null
          name: string
          slug: string
          sort_order?: number
          tagline?: string | null
        }
        Update: {
          id?: string
          image_url?: string | null
          name?: string
          slug?: string
          sort_order?: number
          tagline?: string | null
        }
        Relationships: []
      }
      customer_blocks: {
        Row: {
          blocked_by: string | null
          created_at: string
          reason: string | null
          user_id: string
        }
        Insert: {
          blocked_by?: string | null
          created_at?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      design_drafts: {
        Row: {
          ai_notes: string | null
          config: Json
          created_at: string
          estimated_days: number | null
          estimated_price: number | null
          id: string
          matched_seller_id: string | null
          share_token: string
          status: string
          sustainability_score: number | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_notes?: string | null
          config?: Json
          created_at?: string
          estimated_days?: number | null
          estimated_price?: number | null
          id?: string
          matched_seller_id?: string | null
          share_token?: string
          status?: string
          sustainability_score?: number | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_notes?: string | null
          config?: Json
          created_at?: string
          estimated_days?: number | null
          estimated_price?: number | null
          id?: string
          matched_seller_id?: string | null
          share_token?: string
          status?: string
          sustainability_score?: number | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          seller_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          seller_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          seller_id?: string
          user_id?: string
        }
        Relationships: []
      }
      measurements: {
        Row: {
          data: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          data?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          image_url: string | null
          order_id: string
          price: number
          product_id: string
          qty: number
          seller_id: string
          title: string
        }
        Insert: {
          id?: string
          image_url?: string | null
          order_id: string
          price: number
          product_id: string
          qty?: number
          seller_id: string
          title: string
        }
        Update: {
          id?: string
          image_url?: string | null
          order_id?: string
          price?: number
          product_id?: string
          qty?: number
          seller_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          production_stage: Database["public"]["Enums"]["production_stage"]
          shipping_address: Json | null
          status: Database["public"]["Enums"]["order_status"]
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          production_stage?: Database["public"]["Enums"]["production_stage"]
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          production_stage?: Database["public"]["Enums"]["production_stage"]
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      product_passports: {
        Row: {
          authenticity_code: string
          care_instructions: string | null
          created_at: string
          eco_score: number | null
          fabric_composition: string | null
          fabric_origin: string | null
          made_in: string | null
          mill: string | null
          product_id: string
          production_days: number | null
          repair_history: Json
          sustainability_notes: string | null
          technique: string | null
          updated_at: string
        }
        Insert: {
          authenticity_code?: string
          care_instructions?: string | null
          created_at?: string
          eco_score?: number | null
          fabric_composition?: string | null
          fabric_origin?: string | null
          made_in?: string | null
          mill?: string | null
          product_id: string
          production_days?: number | null
          repair_history?: Json
          sustainability_notes?: string | null
          technique?: string | null
          updated_at?: string
        }
        Update: {
          authenticity_code?: string
          care_instructions?: string | null
          created_at?: string
          eco_score?: number | null
          fabric_composition?: string | null
          fabric_origin?: string | null
          made_in?: string | null
          mill?: string | null
          product_id?: string
          production_days?: number | null
          repair_history?: Json
          sustainability_notes?: string | null
          technique?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_passports_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      production_events: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          order_id: string
          stage: Database["public"]["Enums"]["production_stage"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          order_id: string
          stage: Database["public"]["Enums"]["production_stage"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          order_id?: string
          stage?: Database["public"]["Enums"]["production_stage"]
        }
        Relationships: [
          {
            foreignKeyName: "production_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          images: string[]
          is_featured: boolean
          occasions: string[]
          price: number
          seller_id: string
          status: Database["public"]["Enums"]["product_status"]
          stock: number
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_featured?: boolean
          occasions?: string[]
          price: number
          seller_id: string
          status?: Database["public"]["Enums"]["product_status"]
          stock?: number
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          images?: string[]
          is_featured?: boolean
          occasions?: string[]
          price?: number
          seller_id?: string
          status?: Database["public"]["Enums"]["product_status"]
          stock?: number
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_trust_scores"
            referencedColumns: ["seller_id"]
          },
          {
            foreignKeyName: "products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string
          id: string
          product_id: string
          rating: number
        }
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id: string
          id?: string
          product_id: string
          rating: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          product_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_badges: {
        Row: {
          awarded_by: string | null
          badge: Database["public"]["Enums"]["seller_badge_type"]
          created_at: string
          id: string
          note: string | null
          seller_id: string
        }
        Insert: {
          awarded_by?: string | null
          badge: Database["public"]["Enums"]["seller_badge_type"]
          created_at?: string
          id?: string
          note?: string | null
          seller_id: string
        }
        Update: {
          awarded_by?: string | null
          badge?: Database["public"]["Enums"]["seller_badge_type"]
          created_at?: string
          id?: string
          note?: string | null
          seller_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_badges_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_trust_scores"
            referencedColumns: ["seller_id"]
          },
          {
            foreignKeyName: "seller_badges_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sellers: {
        Row: {
          address: string | null
          bank_details: Json | null
          banner_url: string | null
          bio: string | null
          business_reg_url: string | null
          certifications: string[]
          completion_rate: number
          created_at: string
          delivery_success_rate: number
          email: string | null
          full_name: string | null
          gallery_urls: string[]
          gov_id_url: string | null
          intro_video_url: string | null
          location: string | null
          logo_url: string | null
          phone: string | null
          portfolio_urls: string[] | null
          profile_photo_url: string | null
          rating: number
          rejection_reason: string | null
          response_time_mins: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          seller_level: string
          social_links: Json | null
          specializations: string[]
          specialty: string | null
          status: Database["public"]["Enums"]["seller_status"]
          store_name: string
          story: string | null
          submitted_at: string | null
          updated_at: string
          user_id: string
          verified: boolean
          years_experience: number | null
        }
        Insert: {
          address?: string | null
          bank_details?: Json | null
          banner_url?: string | null
          bio?: string | null
          business_reg_url?: string | null
          certifications?: string[]
          completion_rate?: number
          created_at?: string
          delivery_success_rate?: number
          email?: string | null
          full_name?: string | null
          gallery_urls?: string[]
          gov_id_url?: string | null
          intro_video_url?: string | null
          location?: string | null
          logo_url?: string | null
          phone?: string | null
          portfolio_urls?: string[] | null
          profile_photo_url?: string | null
          rating?: number
          rejection_reason?: string | null
          response_time_mins?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_level?: string
          social_links?: Json | null
          specializations?: string[]
          specialty?: string | null
          status?: Database["public"]["Enums"]["seller_status"]
          store_name: string
          story?: string | null
          submitted_at?: string | null
          updated_at?: string
          user_id: string
          verified?: boolean
          years_experience?: number | null
        }
        Update: {
          address?: string | null
          bank_details?: Json | null
          banner_url?: string | null
          bio?: string | null
          business_reg_url?: string | null
          certifications?: string[]
          completion_rate?: number
          created_at?: string
          delivery_success_rate?: number
          email?: string | null
          full_name?: string | null
          gallery_urls?: string[]
          gov_id_url?: string | null
          intro_video_url?: string | null
          location?: string | null
          logo_url?: string | null
          phone?: string | null
          portfolio_urls?: string[] | null
          profile_photo_url?: string | null
          rating?: number
          rejection_reason?: string | null
          response_time_mins?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seller_level?: string
          social_links?: Json | null
          specializations?: string[]
          specialty?: string | null
          status?: Database["public"]["Enums"]["seller_status"]
          store_name?: string
          story?: string | null
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
          verified?: boolean
          years_experience?: number | null
        }
        Relationships: []
      }
      stylist_profiles: {
        Row: {
          last_picks: Json
          prefs: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          last_picks?: Json
          prefs?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          last_picks?: Json
          prefs?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wishlists: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      seller_trust_scores: {
        Row: {
          account_age_days: number | null
          avg_rating: number | null
          orders_cancelled: number | null
          orders_delivered: number | null
          orders_total: number | null
          review_count: number | null
          seller_id: string | null
          status: Database["public"]["Enums"]["seller_status"] | null
          trust_score: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      bootstrap_first_admin: { Args: { target_email: string }; Returns: string }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "customer" | "seller" | "admin"
      order_status:
        | "pending"
        | "accepted"
        | "in_production"
        | "shipped"
        | "delivered"
        | "cancelled"
        | "rejected"
      product_status: "draft" | "published" | "archived"
      production_stage:
        | "accepted"
        | "measurements_confirmed"
        | "fabric_purchased"
        | "pattern_design"
        | "cutting"
        | "stitching"
        | "embroidery"
        | "quality_check"
        | "packaging"
        | "pickup_scheduled"
        | "out_for_delivery"
        | "delivered"
      seller_badge_type:
        | "verified_seller"
        | "top_rated"
        | "premium_boutique"
        | "handmade_expert"
        | "fast_delivery"
        | "trending_designer"
        | "premium_partner"
        | "best_seller"
      seller_status:
        | "pending"
        | "under_review"
        | "approved"
        | "rejected"
        | "suspended"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["customer", "seller", "admin"],
      order_status: [
        "pending",
        "accepted",
        "in_production",
        "shipped",
        "delivered",
        "cancelled",
        "rejected",
      ],
      product_status: ["draft", "published", "archived"],
      production_stage: [
        "accepted",
        "measurements_confirmed",
        "fabric_purchased",
        "pattern_design",
        "cutting",
        "stitching",
        "embroidery",
        "quality_check",
        "packaging",
        "pickup_scheduled",
        "out_for_delivery",
        "delivered",
      ],
      seller_badge_type: [
        "verified_seller",
        "top_rated",
        "premium_boutique",
        "handmade_expert",
        "fast_delivery",
        "trending_designer",
        "premium_partner",
        "best_seller",
      ],
      seller_status: [
        "pending",
        "under_review",
        "approved",
        "rejected",
        "suspended",
      ],
    },
  },
} as const
