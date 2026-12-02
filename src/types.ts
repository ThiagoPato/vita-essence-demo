export type Product = {
  id: string; name: string; category: string; description: string; price: number; image: string;
  images?: string[]; video_url?: string | null; details?: string; badge?: string | null;
  stock?: number; active?: boolean; featured?: boolean; created_at?: string; updated_at?: string;
};
export type CartItem = Product & { quantity: number };