const weeks = [
  "Jun 1 \u2013 Jun 4",
  "Jun 5 \u2013 Jun 11",
  "Jun 12 \u2013 Jun 18",
  "Jun 19 \u2013 Jun 25",
  "Jun 26 \u2013 Jul 2",
  "Jul 3 \u2013 Jul 9",
  "Jul 10 \u2013 Jul 16",
  "Jul 17 \u2013 Jul 23",
  "Jul 24 \u2013 Jul 30",
  "Jul 31 \u2013 Aug 6",
  "Aug 7 \u2013 Aug 13",
  "Aug 14 \u2013 Aug 20",
  "Aug 21 \u2013 Aug 27",
  "Aug 28 \u2013 Aug 31",
];
const places = new Map(
  Object.entries({
    "Washington, DC": [38.907, -77.04],
    Detroit: [42.33, -83.05],
    Chicago: [41.88, -87.63],
    Houston: [29.76, -95.37],
    Seattle: [47.61, -122.33],
    "New Orleans": [29.95, -90.07],
    Arlington: [38.88, -77.1],
    Alexandria: [38.8, -77.05],
    Bethesda: [38.98, -77.1],
    Baltimore: [39.29, -76.61],
    Richmond: [37.54, -77.44],
    Charlottesville: [38.03, -78.48],
  }),
);
const trips = ["Guys Trip", "Couples Getaway", "Family Trip"],
  interest = ["Definitely", "Maybe", "Probably out"],
  avail = ["Works", "Probably", "Can’t", "Unsure"],
  timing = ["Weekend only", "Weekdays too", "Prefer weekdays", "Flexible"];
const activities = [
  "National parks & camping|Golf|Fishing|Rafting|Hiking|Cabin & campfire|Sporting event|Beach weekend",
  "Wine country|Beach resort|Dining & nightlife|Mountain retreat|Spa & relaxation|International getaway",
  "Beach|Lake|Mountains|Pool & resort activities|National parks|Private cabins|One big house",
].map((s) => s.split("|"));
const drive = [
    "No driving",
    "Up to 3 h",
    "3–5 h",
    "5–7 h",
    "7–10 h",
    "10+ h",
    "Road trip!",
    "Unsure",
  ],
  hours = [0, 3, 5, 7, 10, 10, 12, null];
const flex = [
  "Definitely",
  "A little",
  "That’s my ceiling",
  "Depends on the trip",
];
const fly = [
  "Absolutely",
  "If fares are reasonable",
  "Direct only",
  "Prefer driving",
  "Flying is out",
  "Unsure",
];
const extras = ["No extra time", "+1 hour", "+2 hours", "+3 hours"];
const lengths = ["2 nights", "3 nights", "4 nights", "A week", "Flexible"],
  beds = [
    "Hotel or resort",
    "Private cabin",
    "Shared house",
    "Camping",
    "Flexible",
  ];
function money(i) {
  return (
    i === 0
      ? "Under $500|$500–750|$750–1,000|$1,000–1,500|$1,500+|Flexible"
      : "Under $1,000|$1,000–1,500|$1,500–2,000|$2,000–3,000|$3,000+|Flexible"
  ).split("|");
}
const on = (d, i) => interest.slice(0, 2).includes(d["interest" + i]);
function clean8(raw) {
  const d = { version: 8 };
  const pick = (k, a) => (d[k] = a.includes(raw[k]) ? raw[k] : "");
  const txt = (k, n = 80) =>
    (d[k] = typeof raw[k] === "string" ? raw[k].trim().slice(0, n) : "");
  trips.forEach((_, i) => pick("interest" + i, interest));
  txt("notes", 1500);
  const chosen = trips.filter((_, i) => on(d, i));
  if (!chosen.length) return d;
  if (chosen.length === 1) d.first = chosen[0];
  else pick("first", [...chosen, "Any of these"]);
  txt("city");
  txt("airport");
  pick("timing", timing);
  if (places.has(d.city)) d.point = places.get(d.city);
  else if (
    d.city &&
    Number.isFinite(raw.lat) &&
    Number.isFinite(raw.lon) &&
    raw.lat >= 24 &&
    raw.lat <= 50 &&
    raw.lon >= -125 &&
    raw.lon <= -66
  ) {
    d.lat = raw.lat;
    d.lon = raw.lon;
    d.point = [d.lat, d.lon];
  }
  if (on(d, 2)) {
    pick("adults", ["1", "2", "3", "4", "5", "6"]);
    pick(
      "kids",
      Array.from({ length: 11 }, (_, i) => String(i)),
    );
    if (d.kids !== "0") txt("ages");
  }
  weeks.forEach((_, i) => {
    if (!pick("week" + i, avail)) d["week" + i] = "Unsure";
  });
  trips.forEach((_, i) => {
    if (!on(d, i)) return;
    for (let [k, a] of Object.entries({
      total: money(i),
      stay: money(i),
      flex,
      drive,
      fly,
      length: lengths,
      beds,
    }))
      pick(k + i, a);
    if (hours[drive.indexOf(d["drive" + i])]) pick("extra" + i, extras);
    for (let [k, a] of [
      ["fun", activities[i]],
      ["ideas", i === 2 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [9 + i]],
    ]) {
      let values = raw[k + i];
      d[k + i] = Array.isArray(values)
        ? a.filter((x) => values.includes(x)).slice(0, k === "fun" ? 3 : 10)
        : [];
    }
  });
  return d;
}
function upgrade(b) {
  if (b?.version === 8) return clean8(b);
  let a = b?.answers || [],
    get = (i, k) => a[i]?.find((e) => e[0] === k)?.[1],
    selected = get(0, "Trip selections") || "";
  let d = {
    city: b?.map?.city,
    lat: b?.map?.point?.[0],
    lon: b?.map?.point?.[1],
    notes: get(0, "Notes"),
    kids: get(3, "Kids"),
    adults: get(3, "Adults"),
  };
  ["Guys Trip", "Parents Getaway", "Family Trip"].forEach((n, i) => {
    let old = get(i + 1, "How interested are you?");
    d["interest" + i] =
      old === "Can’t make it"
        ? interest[2]
        : old === "Definitely in!"
          ? interest[0]
          : old || selected.includes(n)
            ? interest[1]
            : "";
  });
  weeks.forEach(
    (w, i) =>
      (d["week" + i] = a[0]?.some(([k, v]) => k === "Weeks" && v === w)
        ? "Works"
        : "Unsure"),
  );
  return clean8(d);
}
function tally(arr) {
  let o = {};
  for (let v of arr) if (v !== "" && v != null) o[v] = (o[v] || 0) + 1;
  return o;
}
function summarize(rows) {
  let saved = rows.filter((r) => r.body),
    all = saved.map((r) => upgrade(r.body)),
    ready = all.filter((d) => trips.some((_, i) => on(d, i)));
  function calendar(ds) {
    return weeks
      .map((week, i) => ({ week, ...tally(ds.map((d) => d["week" + i])) }))
      .sort(
        (a, b) =>
          (b.Works || 0) - (a.Works || 0) ||
          (b.Probably || 0) - (a.Probably || 0),
      );
  }
  return {
    responses: all.length,
    legacy: saved.filter((r) => r.body.version !== 8).length,
    first: tally(ready.map((d) => d.first)),
    timing: tally(ready.map((d) => d.timing)),
    dates: calendar(ready),
    trips: trips.map((trip, i) => {
      let ds = all.filter((d) => on(d, i));
      return {
        trip,
        interest: tally(all.map((d) => d["interest" + i])),
        dates: calendar(ds),
        ...Object.fromEntries(
          [
            "total",
            "stay",
            "flex",
            "drive",
            "extra",
            "fly",
            "length",
            "beds",
            "fun",
            "ideas",
          ].map((k) => [k, tally(ds.flatMap((d) => d[k + i]))]),
        ),
        ...(i === 2
          ? {
              completeCounts: ds.filter((d) => d.adults && d.kids).length,
              knownGuests: ds.reduce(
                (n, d) => n + Number(d.adults || 0) + Number(d.kids || 0),
                0,
              ),
            }
          : {}),
      };
    }),
    map: saved.flatMap((r, j) => {
      let d = all[j];
      return d.point
        ? [
            {
              name: r.name,
              city: d.city,
              point: d.point,
              ranges: trips.map((_, i) => {
                if (!on(d, i)) return null;
                let base =
                  hours[drive.indexOf(d["drive" + i])] ??
                  r.body.map?.hours?.[i];
                return Number.isFinite(base)
                  ? [base, base + (parseInt(d["extra" + i]) || 0)]
                  : null;
              }),
            },
          ]
        : [];
    }),
  };
}
export { clean8, summarize, upgrade };
