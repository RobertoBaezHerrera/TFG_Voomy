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
      campuses: {
        Row: {
          created_at: string
          id: string
          name: string
          university_id: string
        }
        Insert: {
          created_at?: string
          id: string
          name: string
          university_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          university_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campuses_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          bio: string | null
          campus_id: string | null
          campus_name: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          music_preferences: string[]
          rating: number
          role: string
          travel_preferences: string[]
          trips_completed: number
          university_id: string | null
          university_name: string | null
          updated_at: string
          verified: boolean
        }
        Insert: {
          bio?: string | null
          campus_id?: string | null
          campus_name?: string | null
          created_at?: string
          display_name: string
          email: string
          id: string
          music_preferences?: string[]
          rating?: number
          role?: string
          travel_preferences?: string[]
          trips_completed?: number
          university_id?: string | null
          university_name?: string | null
          updated_at?: string
          verified?: boolean
        }
        Update: {
          bio?: string | null
          campus_id?: string | null
          campus_name?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          music_preferences?: string[]
          rating?: number
          role?: string
          travel_preferences?: string[]
          trips_completed?: number
          university_id?: string | null
          university_name?: string | null
          updated_at?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_campus_university_fk"
            columns: ["university_id", "campus_id"]
            isOneToOne: false
            referencedRelation: "campuses"
            referencedColumns: ["university_id", "id"]
          },
          {
            foreignKeyName: "profiles_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_bookings: {
        Row: {
          active: boolean
          created_at: string
          days: Database["public"]["Enums"]["weekday"][]
          id: string
          trip_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          days?: Database["public"]["Enums"]["weekday"][]
          id?: string
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          days?: Database["public"]["Enums"]["weekday"][]
          id?: string
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seat_requests: {
        Row: {
          created_at: string
          driver_id: string
          id: string
          occurrence_date: string
          repeat_recurring: boolean
          requester_id: string
          requester_name: string
          status: Database["public"]["Enums"]["request_status"]
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          driver_id: string
          id?: string
          occurrence_date: string
          repeat_recurring?: boolean
          requester_id: string
          requester_name: string
          status?: Database["public"]["Enums"]["request_status"]
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          id?: string
          occurrence_date?: string
          repeat_recurring?: boolean
          requester_id?: string
          requester_name?: string
          status?: Database["public"]["Enums"]["request_status"]
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seat_requests_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seat_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seat_requests_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_ratings: {
        Row: {
          created_at: string
          id: string
          occurrence_date: string | null
          ratee_id: string
          ratee_role: Database["public"]["Enums"]["trip_rating_role"]
          rater_id: string
          score: number
          trip_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          occurrence_date?: string | null
          ratee_id: string
          ratee_role: Database["public"]["Enums"]["trip_rating_role"]
          rater_id: string
          score: number
          trip_id: string
        }
        Update: {
          created_at?: string
          id?: string
          occurrence_date?: string | null
          ratee_id?: string
          ratee_role?: Database["public"]["Enums"]["trip_rating_role"]
          rater_id?: string
          score?: number
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_ratings_ratee_id_fkey"
            columns: ["ratee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_ratings_rater_id_fkey"
            columns: ["rater_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_ratings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          campus_id: string | null
          cancelled_occurrence_dates: string[]
          created_at: string
          departure_time: string
          destination: string
          destination_share_link: string | null
          direction: Database["public"]["Enums"]["trip_direction"]
          driver_id: string
          driver_name: string
          driver_rating: number
          end_time: string
          id: string
          jam_link: string | null
          music: boolean
          origin: string
          origin_share_link: string | null
          pets: boolean
          price: number
          recurring: boolean
          recurring_days: Database["public"]["Enums"]["weekday"][]
          request_window_minutes: number
          seats_available: number
          smoking: boolean
          status: Database["public"]["Enums"]["trip_status"]
          total_seats: number
          university_id: string | null
          updated_at: string
          vehicle: Json | null
        }
        Insert: {
          campus_id?: string | null
          cancelled_occurrence_dates?: string[]
          created_at?: string
          departure_time: string
          destination: string
          destination_share_link?: string | null
          direction: Database["public"]["Enums"]["trip_direction"]
          driver_id: string
          driver_name: string
          driver_rating?: number
          end_time: string
          id?: string
          jam_link?: string | null
          music?: boolean
          origin: string
          origin_share_link?: string | null
          pets?: boolean
          price?: number
          recurring?: boolean
          recurring_days?: Database["public"]["Enums"]["weekday"][]
          request_window_minutes?: number
          seats_available: number
          smoking?: boolean
          status?: Database["public"]["Enums"]["trip_status"]
          total_seats: number
          university_id?: string | null
          updated_at?: string
          vehicle?: Json | null
        }
        Update: {
          campus_id?: string | null
          cancelled_occurrence_dates?: string[]
          created_at?: string
          departure_time?: string
          destination?: string
          destination_share_link?: string | null
          direction?: Database["public"]["Enums"]["trip_direction"]
          driver_id?: string
          driver_name?: string
          driver_rating?: number
          end_time?: string
          id?: string
          jam_link?: string | null
          music?: boolean
          origin?: string
          origin_share_link?: string | null
          pets?: boolean
          price?: number
          recurring?: boolean
          recurring_days?: Database["public"]["Enums"]["weekday"][]
          request_window_minutes?: number
          seats_available?: number
          smoking?: boolean
          status?: Database["public"]["Enums"]["trip_status"]
          total_seats?: number
          university_id?: string | null
          updated_at?: string
          vehicle?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "trips_campus_university_fk"
            columns: ["university_id", "campus_id"]
            isOneToOne: false
            referencedRelation: "campuses"
            referencedColumns: ["university_id", "id"]
          },
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      universities: {
        Row: {
          created_at: string
          email_domains: string[]
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          email_domains?: string[]
          id: string
          name: string
        }
        Update: {
          created_at?: string
          email_domains?: string[]
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_vehicles: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_eco_friendly: boolean
          model: string
          plate: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_eco_friendly?: boolean
          model: string
          plate?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_eco_friendly?: boolean
          model?: string
          plate?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_vehicles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_trip_rating: {
        Args: {
          p_occurrence_date?: string | null
          p_ratee_id: string
          p_score: number
          p_trip_id: string
        }
        Returns: Database["public"]["Tables"]["trip_ratings"]["Row"]
      }
      cancel_next_trip_occurrence: {
        Args: {
          p_occurrence_date: string
          p_trip_id: string
        }
        Returns: Database["public"]["Tables"]["trips"]["Row"]
      }
      cancel_request: {
        Args: {
          p_request_id: string
        }
        Returns: Database["public"]["Tables"]["seat_requests"]["Row"]
      }
      cancel_recurring_booking: {
        Args: {
          p_booking_id: string
        }
        Returns: Database["public"]["Tables"]["recurring_bookings"]["Row"]
      }
      cancel_recurring_trip: {
        Args: {
          p_trip_id: string
        }
        Returns: Database["public"]["Tables"]["trips"]["Row"]
      }
      cancel_trip: {
        Args: {
          p_trip_id: string
        }
        Returns: Database["public"]["Tables"]["trips"]["Row"]
      }
      get_pending_trip_ratings_for_current_user: {
        Args: Record<PropertyKey, never>
        Returns: {
          destination: string
          occurrence_date: string | null
          occurrence_departure_at: string
          occurrence_end_at: string
          origin: string
          ratee_id: string
          ratee_name: string
          ratee_role: Database["public"]["Enums"]["trip_rating_role"]
          recurring: boolean
          trip_id: string
        }[]
      }
      request_seat: {
        Args: {
          p_repeat_recurring?: boolean
          p_trip_id: string
        }
        Returns: Database["public"]["Tables"]["seat_requests"]["Row"]
      }
      respond_to_request: {
        Args: {
          p_request_id: string
          p_status: Database["public"]["Enums"]["request_status"]
        }
        Returns: Database["public"]["Tables"]["seat_requests"]["Row"]
      }
      update_current_user_university_selection: {
        Args: {
          selected_campus_id: string
          selected_university_id: string
        }
        Returns: Database["public"]["Tables"]["profiles"]["Row"]
      }
      verify_current_user_university_email: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Tables"]["profiles"]["Row"]
      }
    }
    Enums: {
      request_status: "pending" | "accepted" | "rejected" | "cancelled"
      trip_direction: "ida" | "vuelta"
      trip_rating_role: "driver" | "passenger"
      trip_status: "active" | "completed" | "cancelled"
      weekday:
        | "Monday"
        | "Tuesday"
        | "Wednesday"
        | "Thursday"
        | "Friday"
        | "Saturday"
        | "Sunday"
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
      request_status: ["pending", "accepted", "rejected", "cancelled"],
      trip_direction: ["ida", "vuelta"],
      trip_rating_role: ["driver", "passenger"],
      trip_status: ["active", "completed", "cancelled"],
      weekday: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
    },
  },
} as const
