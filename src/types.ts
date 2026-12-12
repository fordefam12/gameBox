export interface Named {
  id: number;
  name: string;
  slug: string;
}

export interface GameSummary {
  id: number;
  slug: string;
  name: string;
  background_image: string | null;
  rating: number;
  ratings_count: number;
  added: number;
  released: string | null;
  genres?: Named[];
}

export interface GameDetail extends GameSummary {
  description_raw: string;
  background_image_additional: string | null;
  esrb_rating: { name: string } | null;
  parent_platforms: { platform: Named }[] | null;
  genres: Named[];
  metacritic: number | null;
  website: string;
}

export interface Paged<T> {
  count: number;
  results: T[];
}

export interface Recommendation {
  id: number;
  slug: string;
  name: string;
  background_image: string | null;
  rating: number;
  released: string | null;
  score: number;
  shared: string[];
}
