import { Router, type IRouter } from "express";
import {
  SearchGeocodeQueryParams,
  SearchGeocodeResponse,
  ReverseGeocodeQueryParams,
  ReverseGeocodeResponse,
} from "@workspace/api-zod";
import {
  searchPlaces,
  reverseGeocodePlace,
  UpstreamGeocodeError,
} from "../lib/geocode";

const router: IRouter = Router();

router.get("/geocode", async (req, res): Promise<void> => {
  const parsed = SearchGeocodeQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const results = await searchPlaces(parsed.data.q);
    res.json(SearchGeocodeResponse.parse(results));
  } catch (err) {
    if (err instanceof UpstreamGeocodeError) {
      req.log.error({ err }, "Geocode search failed");
      res.status(502).json({ error: "Address search is temporarily unavailable" });
      return;
    }
    throw err;
  }
});

router.get("/reverse-geocode", async (req, res): Promise<void> => {
  const parsed = ReverseGeocodeQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const result = await reverseGeocodePlace(parsed.data.lat, parsed.data.lng);
    res.json(ReverseGeocodeResponse.parse(result));
  } catch (err) {
    if (err instanceof UpstreamGeocodeError) {
      req.log.error({ err }, "Reverse geocode failed");
      res.status(502).json({ error: "Location lookup is temporarily unavailable" });
      return;
    }
    throw err;
  }
});

export default router;
