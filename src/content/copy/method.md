---
title: Method · Sthal
description: "Where Sthal’s hydropower data comes from, which figures are measured and which are modelled, how the six factors are judged, and what we still don’t know."
heading: Method
lead: Where the numbers come from, what we do with them, and what we still don’t know.
sections:
  - title: The plants
    blocks:
      - text: The atlas starts from the Nepal Electricity Authority’s list of operating plants. Names and capacities follow that list.
        source: nea-annual-2026
      - text: Locations come from OpenStreetMap, Wikidata and the Global Power Plant Database. A plant appears on the map only if one of them gives its position. Today that is {plants} plants.
        source: osm
      - text: Four plants on the Trishuli are marked because they were reported damaged or affected in the flood of 26 August 2026. A fifth, Devighat, was reported too; we have no reliable location for it, so it is not on the map. We have not found a public update on their status since.
        source: onlinekhabar-flood-2026
  - title: Monthly output
    blocks:
      - text: For {measured} plants run directly by the authority we use its published energy for each Nepali month, divided by the hours in that month. Those figures are measured.
        source: nea-annual-2026
      - text: For the other {modelled} we take the plant’s capacity and apply the monthly average for its group, either private plants or the authority’s subsidiaries. Those figures are modelled. They show the season well and the individual plant poorly, because they hide outages, curtailment and the character of each river.
      - text: The national totals on the home page add up all generation inside Nepal, including a small amount of solar. Exports and imports are listed separately in the same table.
        source: nea-annual-2026
factors:
  title: The six factors
  intro: A study judges every plant on the same six questions. Scores are not published in the atlas yet.
  items:
    - name: Curtailed energy
      text: Energy the plant could have made and was told not to. The best record is the plant’s own dispatch log, which we ask for in a study.
    - name: Legal eligibility
      text: Whether the plant can sell directly to a buyer. The Open Access Directive lets plants above 1 MW sell to Nepali businesses. Several rules it depends on were still drafts in September 2026.
      source: nepali-times-open-access-2026
    - name: Fiber distance
      text: Distance along a buildable route from the powerhouse to usable fiber, not a straight line on a map.
    - name: Flood and glacial lakes
      text: Past floods on the same river, and the glacial lakes that drain into it.
    - name: Earthquake hazard
      text: Expected ground shaking at the headworks and the powerhouse, which can be kilometres apart.
    - name: Winter output
      text: Average output in the driest months against the load a buyer needs all year.
limits:
  title: What we don’t know
  items:
    - Locations can mark the powerhouse, the headworks or the dam, depending on who mapped them.
    - The map leaves out every plant without a public position, so some basins look emptier than they are.
    - There is no public list, plant by plant, of which projects are in contingency. We show a national count and nothing more.
    - Nearly 900 MW is an estimate reported from the producers’ association for certain times in the monsoon. It is not a measured average.
updates:
  title: When it changes
  text: Plant data was last updated on 16 December 2026. Capacities follow the authority’s annual report, which comes out each August.
sourcesTitle: Sources
---
