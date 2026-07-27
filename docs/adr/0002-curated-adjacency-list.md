# Use a Curated Adjacency List for Route Rules

Geoapp uses a curated adjacency list as the source of truth for land-border route validation, while map geometry is used for visual country shapes. Deriving game rules directly from polygons would make puzzles vulnerable to geometry simplification, coastline artifacts, enclaves, tiny countries, and dataset-specific border quirks; a curated graph is easier to test, explain, and keep stable for daily play.
