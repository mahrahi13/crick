import React from "react";
import CrudPage from "../../components/admin/CrudPage.jsx";

const fields = [
  { name: "title", label: "Match Title", required: true, placeholder: "Final — Shyamol Sangha vs Rupganj Warriors", bn: "ম্যাচের শিরোনাম" },
  { name: "tournamentId", label: "Tournament", type: "select", options: "tournaments", required: true, bn: "টুর্নামেন্ট" },
  { name: "teamAId", label: "Team A", type: "select", options: "teams", required: true, bn: "দল এ" },
  { name: "teamBId", label: "Team B", type: "select", options: "teams", required: true, bn: "দল বি" },
  { name: "venue", label: "Venue", required: true, placeholder: "Nabinagar Cricket Ground", bn: "ভেন্যু" },
  { name: "matchDate", label: "Match Date", type: "date", required: true, bn: "ম্যাচের তারিখ" },
  {
    name: "overs", label: "Overs", type: "number", min: 1, required: true, placeholder: "20",
    bn: "ওভার সংখ্যা",
  },
  {
    name: "ballType", label: "Ball Type", type: "select", required: true,
    options: [
      { value: "tape-tennis", label: "Tape Tennis" },
      { value: "hard-tennis", label: "Hard Tennis" },
      { value: "leather", label: "Leather Ball" },
      { value: "custom", label: "Custom local format" },
    ],
    bn: "বলের ধরন",
  },
  {
    name: "format", label: "Match Format", type: "select",
    options: ["T20", "T10", "ODI-style", "Test-style", "Custom"],
    bn: "ম্যাচ ফরম্যাট",
  },
  {
    name: "playersPerTeam", label: "Players Per Team", type: "number", min: 1, placeholder: "11",
    bn: "প্রতি দলে খেলোয়াড়",
  },
  {
    name: "tossWinnerId", label: "Toss Winner", type: "select", options: "teams",
    bn: "টস বিজয়ী",
  },
  {
    name: "tossDecision", label: "Toss Decision", type: "select",
    options: [
      { value: "bat", label: "Bat" },
      { value: "bowl", label: "Bowl" },
    ],
    bn: "টস সিদ্ধান্ত",
  },
  {
    name: "status", label: "Status", type: "select",
    options: [
      { value: "scheduled", label: "Scheduled" },
      { value: "live", label: "Live" },
      { value: "completed", label: "Completed" },
    ],
    bn: "স্ট্যাটাস",
  },
  { name: "result", label: "Result (when completed)", placeholder: "SHY won by 12 runs", bn: "ফলাফল" },
];

export default function MatchesPage() {
  return (
    <CrudPage
      collectionName="matches"
      title="MATCH" titleAccent="MANAGEMENT"
      bn="ম্যাচ তৈরি ও কনফিগারেশন — দল, ভেন্যু, ওভার, বলের ধরন, টস"
      fields={fields}
      refs={{ tournaments: "tournaments", teams: "teams" }}
      listRow={(d, refDocs) => {
        const a = (refDocs.teams || []).find((t) => t.id === d.teamAId);
        const b = (refDocs.teams || []).find((t) => t.id === d.teamBId);
        const tour = (refDocs.tournaments || []).find((t) => t.id === d.tournamentId);
        return {
          title: d.title || `${a?.name || "?"} vs ${b?.name || "?"}`,
          subtitle: [
            tour?.name,
            d.matchDate,
            `${d.overs ?? "?"} ov · ${d.ballType || "?"}`,
            d.status || "scheduled",
          ].filter(Boolean).join(" · "),
          image: a?.logoURL,
        };
      }}
    />
  );
}
