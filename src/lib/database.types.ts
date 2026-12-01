/**
 * Hand-written from supabase/migrations, in the shape `supabase gen types`
 * would produce. Only the tables this app uses are listed. Keep in sync with
 * the schema manually.
 */

export type Audience = 'me' | 'together'
export type Status = 'want' | 'watching' | 'done' | 'dropped'

type ShowRow = {
  tmdb_id: number
  name: string
  original_name: string | null
  first_air_year: number | null
  poster_path: string | null
  overview: string | null
  number_of_seasons: number | null
  tmdb_status: string | null
  next_air_date: string | null
  cached_at: string
}

type BacklogRow = {
  household_id: string
  tmdb_id: number
  audience: Audience
  status: Status
  current_season: number | null
  /** Manual order within (household, audience, status); lower first, null last. */
  position: number | null
  added_at: string
  updated_at: string
}

export type Database = {
  public: {
    Tables: {
      household_members: {
        Row: { household_id: string; user_id: string; created_at: string }
        Insert: { household_id: string; user_id: string; created_at?: string }
        Update: { household_id?: string; user_id?: string; created_at?: string }
        Relationships: []
      }
      shows: {
        Row: ShowRow
        Insert: Omit<ShowRow, 'cached_at'> & { cached_at?: string }
        Update: Partial<ShowRow>
        Relationships: []
      }
      series_backlog: {
        Row: BacklogRow
        Insert: Omit<BacklogRow, 'status' | 'current_season' | 'position' | 'added_at' | 'updated_at'> &
          Partial<Pick<BacklogRow, 'status' | 'current_season' | 'position' | 'added_at' | 'updated_at'>>
        Update: Partial<BacklogRow>
        Relationships: [
          {
            foreignKeyName: 'series_backlog_tmdb_id_fkey'
            columns: ['tmdb_id']
            isOneToOne: false
            referencedRelation: 'shows'
            referencedColumns: ['tmdb_id']
          },
        ]
      }
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}

export type Show = ShowRow
export type ShowInsert = Database['public']['Tables']['shows']['Insert']
export type BacklogItem = BacklogRow
export type BacklogPatch = Partial<Pick<BacklogRow, 'audience' | 'status' | 'current_season'>>
