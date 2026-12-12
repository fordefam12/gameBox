import importlib.util
import pathlib
import unittest

SPEC = importlib.util.spec_from_file_location(
    "recommend", pathlib.Path(__file__).resolve().parent.parent / "api" / "recommend.py"
)
recommend = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(recommend)


def game(id_, name, genres=(), tags=(), rating=4.0):
    return {
        "id": id_,
        "slug": name.lower().replace(" ", "-"),
        "name": name,
        "rating": rating,
        "genres": [{"slug": g, "name": g.title()} for g in genres],
        "tags": [{"slug": t, "name": t.title(), "language": "eng"} for t in tags],
    }


class RankTests(unittest.TestCase):
    def test_most_similar_game_ranks_first(self):
        target = game(1, "Looter Shooter", ["shooter", "rpg"], ["co-op", "loot", "open-world"])
        candidates = [
            game(2, "Puzzle Thing", ["puzzle"], ["relaxing"]),
            game(3, "Loot Again", ["shooter", "rpg"], ["co-op", "loot"]),
            game(4, "Some Shooter", ["shooter"], ["pvp"]),
        ]
        result = recommend.rank(target, candidates, limit=5)
        self.assertEqual([r["name"] for r in result], ["Loot Again", "Some Shooter"])
        self.assertIn("Shooter", result[0]["shared"])

    def test_excludes_target_duplicates_and_unrelated_games(self):
        target = game(1, "A", ["action"], ["co-op"])
        candidates = [target, game(2, "B", ["action"]), game(2, "B", ["action"]), game(3, "C", ["puzzle"])]
        result = recommend.rank(target, candidates)
        self.assertEqual([r["id"] for r in result], [2])

    def test_rating_breaks_ties(self):
        target = game(1, "A", ["action"])
        candidates = [game(2, "Low", ["action"], rating=1.0), game(3, "High", ["action"], rating=4.8)]
        self.assertEqual(recommend.rank(target, candidates)[0]["name"], "High")

    def test_ignores_non_english_tags(self):
        target = game(1, "A", ["action"])
        target["tags"] = [{"slug": "x", "name": "X", "language": "rus"}]
        self.assertEqual(recommend.features(target), {"g:action": recommend.GENRE_WEIGHT})

    def test_cosine_handles_empty_vectors(self):
        self.assertEqual(recommend.cosine({}, {"a": 1.0}), 0.0)

    def test_empty_pool(self):
        self.assertEqual(recommend.rank(game(1, "A", ["action"]), []), [])


if __name__ == "__main__":
    unittest.main()
