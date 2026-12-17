<div align="center">

# The Cultural Cybersecurity Map

An interactive world map of what academic research says about how people in different countries handle cyber risk and privacy.

<a href="https://fakih-hamid.github.io/cultural-cybersecurity-map/">
  <img src="https://img.shields.io/badge/%E2%96%B6%20%20Open%20the%20map-a5531d?style=for-the-badge&logo=googlemaps&logoColor=white" alt="Open the map" width="230">
</a>

![Studies](https://img.shields.io/badge/studies-52-a5531d?style=flat-square)
![Countries](https://img.shields.io/badge/countries-63-a5531d?style=flat-square)
![Themes](https://img.shields.io/badge/themes-11-a5531d?style=flat-square)
![Deploy](https://img.shields.io/github/actions/workflow/status/Fakih-Hamid/cultural-cybersecurity-map/deploy.yml?style=flat-square&label=deploy)

<a href="https://fakih-hamid.github.io/cultural-cybersecurity-map/">
  <img src="screenshots/map-overview.png" alt="Screenshot of the map" width="90%">
</a>

</div>

## About

Studies on culture and security behavior are spread across many venues (CHI, SOUPS, USENIX Security, PoPETs, HICSS, *Computers & Security*, *New Media & Society*…). This project gathers them in one map, so you can see which countries have been studied, on which questions, and what was found.

The layout is inspired by Erin Meyer's *The Culture Map* (2014): countries are placed on scales between two poles. Here, every position comes from a published study.

## Features

- **Themes**: 11 themes recolor the map (protective habits, phone locking, privacy concern, surveillance acceptance…).
- **Country profiles**: click a country for its findings, and compare it with another.
- **Sources**: each finding links to its paper, with its verification level.

The page also summarizes 13 cross-study takeaways, for example:
- Culture matters little for phishing and passwords, and most where other people are involved (family, colleagues, social influence).
- Across 7 countries, confidence in one's security knowledge predicts behavior better than actual knowledge.
- Privacy concern follows wealth, regulation and experience, not just cultural values.
- Most usable security research comes from Western, rich countries, so "national culture" claims should be read with care.

## Data

All data is in [`src/data/studies.json`](src/data/studies.json). Each study has a verification level:

| Level | Meaning |
|---|---|
| `fulltext` | Figures taken from the full text |
| `abstract` | Findings read in the abstract |
| `secondary` | Reported by another publication citing the study |
| `grey` | Not peer-reviewed (polls, reports), used only where no academic source exists |

No unverified figure goes into the data. When a study gives a percentage, the country sits at that value; otherwise its position is relative within that study. Countries without a study on a theme are shown as *No study yet*.

### Adding a study
1. Add an object to `studies` (countries as ISO 3166 numeric codes, `"840"` = United States).
2. To place countries on a scale, add points (`c`, `pos` or `range`, `study`, `label`) to the matching entry in `dimensions`.
3. Set `verification` and open a pull request.

Coverage is weakest for Latin America, Africa and the Middle East.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
```

Requires Node 22. Stack: Vite, TypeScript, D3 (`d3-geo`), world-atlas TopoJSON. No backend; deployed on GitHub Pages.
