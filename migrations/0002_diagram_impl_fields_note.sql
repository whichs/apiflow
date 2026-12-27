-- APIFLOW note: diagram-impl fields (demanderClientType, marketEvents, ratingTags, userFavorites)
-- live inside app_state.data JSON and browser localStorage. No new D1 tables or columns required.
-- Do NOT run against production unless Joe authorizes a deploy that also migrates app_state payloads.
-- This file documents the local shape only.

-- users[*].demanderClientType?: 'ip_vendor'|'relay'|'station_owner'|'enterprise_direct'|'private_station'|'retail'|''
-- app_state.data.userFavorites: { [userId]: string[] }
-- app_state.data.marketEvents: MarketEvent[]
-- app_state.data.ratingTags: RatingTag[]
-- resources[*].ratingTagIds?: string[]  (optional; assigned by admin from ratingTags)
