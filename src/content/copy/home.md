---
title: Sthal · Site intelligence for Nepal’s hydropower
description: "Sthal scores Nepal’s hydropower plants as sites for data centers: curtailed energy, legal eligibility, fiber, flood, earthquake hazard and winter output."
hero:
  headline: ["Nepal spills power every monsoon.", "We find where it should go."]
  lead: Sthal scores hydropower plants as sites for data centers, one river at a time.
  primary: Request a site study
  quiet: Explore the atlas
  tally: "{mapped} MW of Nepal’s {installed}, on one map. The bigger the dot, the bigger the plant."
spilled: Spilled
number:
  text: of monsoon generation can go unused at times.
  asOf: As of July 2026
monsoon:
  title: One year on Nepal’s rivers
  label: average power generated in Nepal
  peak: In months like this, nearly 900 MW may not be absorbed at times.
  caption: The water stands at the month’s average output. Each dot swells with its plant, and the ring is full capacity. Plants run directly by NEA are measured. The rest are modelled from the national monthly average.
problem:
  - More than 30 finished plants can’t run at full output, because the grid can’t carry what they make.
  - Data centers need clean power, and lots of it, in one place.
  - Matching the two takes someone who knows the river, the line and the law.
score:
  title: How a site is scored
  intro: Six questions, asked of every plant in the same order. Keep scrolling and we’ll ask them on the way up the Trishuli.
  ground: This is the real valley, photographed from space on 21 October 2025, at its true height. The lake, the lines, the flood, the shaking and the snow are drawn to show each question. They are not measurements.
  jump: Skip the valley
  play: Play it in 3D
  stop: Show photos instead
  factors:
    - name: Curtailed energy
      text: How much the plant could generate but is told not to, and in which months.
      fact: Across Nepal it can be nearly 900 MW at times. Plant by plant, no public list exists, so we read the plant’s own dispatch log.
      source: kp-curtailment-2026
    - name: Legal eligibility
      text: Whether it can sell directly to a buyer under the Open Access Directive.
      fact: Above 1 MW it may sell straight to a Nepali business. Some of the rules it needs were still drafts in September 2026.
      source: nepali-times-open-access-2026
    - name: Fiber distance
      text: How far the powerhouse sits from a usable fiber route.
      fact: We measure along ground you could actually lay a cable on. In a valley like this, the straight line is fiction.
    - name: Flood and glacial lakes
      text: What has come down this river before, and what is still held upstream.
      fact: You are standing in it. On 26 August 2026 a flood came down this river. All four plants we map on it were reported damaged or affected.
      source: onlinekhabar-flood-2026
    - name: Earthquake hazard
      text: The shaking the site should be designed for.
      fact: 25 April 2015, magnitude 7.8. It started about 61 km west of Rasuwagadhi, so this valley was shaken from the west.
      source: usgs-gorkha-2015
    - name: Winter output
      text: What is left in February, when the river is low.
      fact: Nepal’s plants averaged {wet} MW in Ashadh and {dry} MW in Falgun. The letters are filled to match.
      source: nea-annual-2026
  end: ["{total} plants.", "The same six questions."]
found: Found
studies:
  title: What you get
  items:
    - name: Site Shortlist
      who: For investors
      text: The sites that fit your load, ranked, with the reasons each one made the list and what could take it off.
      slug: site-shortlist
    - name: Curtailment Assessment
      who: For power producers
      text: What your plant loses to curtailment, month by month, and who could buy that energy instead.
      slug: curtailment-assessment
    - name: Lender Risk Report
      who: For banks
      text: Flood, earthquake, grid and winter-output risk for one plant, written for a credit committee.
      slug: lender-risk-report
  curtailment:
    plant: Your plant
    limit: The most the grid will take
    short: Grid limit
    cut: Energy cut each month, in GWh
    band: The same energy, taken by one steady buyer
    result: "Held to {limit}, this plant loses {gwh} a year. A buyer taking a steady {mw} for {n} would use all of it."
    none: At {limit} nothing is cut. Pull the line down.
    caption: An example on your numbers. The shape of the year is the modelled average of Nepal’s private plants in 2025/26. A study reads your own dispatch log instead.
  report:
    plant: middle-marsyangdi
    facts: "{mw} MW, 132 kV, Lamjung district. Owned by the Nepal Electricity Authority."
    sample: Sample from public records
    question: Four things that could stop this plant from repaying
    caption: A sample, built only from public records. Your report adds the plant’s own.
    labels:
      lake: Thulagi glacial lake
      dam: Middle Marsyangdi dam
      epicentre: "Epicentre, 2015"
      unabsorbed: May not be absorbed at times
      own: "Middle Marsyangdi, {mw} MW"
      rest: "Everything else. One square is 10 MW"
    risks:
      - title: Flood
        text: Thulagi lake lies about {lake} km up the valley. It was ranked third among the region’s potentially dangerous glacial lakes. On 27 September 2026 the plant was stopped as a precaution because the river had risen. It was running again the next day.
        from: [onlinekhabar-thulagi-2026, sharesansar-marsyangdi-2026, sentinel-marsyangdi]
      - title: Earthquake
        text: The magnitude 7.8 earthquake of 25 April 2015 started about {km} km east of here. The report sets out the shaking to expect at the headworks and at the powerhouse.
        from: [usgs-gorkha-2015]
      - title: Grid
        text: At times in the monsoon, nearly {spare} of Nepal’s {installed} MW may not be absorbed. No public list says which plants are held back. The report finds out for this one.
        from: [kp-curtailment-2026, nea-annual-2026]
      - title: Winter
        text: It averaged {high} MW in {highMonth} and {low} MW in {lowMonth}, the driest month. The loan falls due in both.
        from: [nea-annual-2026]
  shortlist:
    label: Your load
    result: "{n} of {total} plants averaged that much in Falgun, the driest month of 2025/26."
    flood: The ones in red have since been hit by the August 2026 flood.
    caption: Each plant is counted on its own. Output is measured where NEA runs the plant and modelled from the national monthly average elsewhere. Pick a name to see it on the atlas.
method:
  title: Method, openly
  text:
    - Every river has a source. So does every number here.
    - Measured numbers are called measured. Modelled numbers are called modelled. When the public record is thin we say so, and a study goes and gets the missing data.
  link: Read the method
  rivers:
    - from: [kp-curtailment-2026]
      figure: unabsorbed
      text: Nearly this much may not be absorbed at times in the monsoon.
      height: 420
    - from: [nepali-times-open-access-2026]
      figure: openAccessMinimum
      text: Above this size, a plant may sell to a business directly.
      height: 600
    - from: [nea-annual-2026]
      figure: installed
      text: Installed across Nepal.
      height: 500
    - from: [osm, wikidata, wri]
      figure: mapped
      text: Plants placed on our map, matched by hand to NEA’s list.
      height: 440
closing:
  line: ["Rivers don’t wait", "for transmission lines."]
  button: Request a site study
---
