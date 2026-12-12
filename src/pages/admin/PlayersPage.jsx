import React from "react";
import CrudPage from "../../components/admin/CrudPage.jsx";

const BATTING_STYLES = ["Right-handed", "Left-handed"];
const BOWLING_STYLES = ["Right-arm fast", "Right-arm medium", "Right-arm off-break", "Right-arm leg-break", "Left-arm fast", "Left-arm medium", "Left-arm orthodox"];

const fields = [
  { name: "name", label: "Player Name", required: true, placeholder: "Full name", bn: "খেলোয়াড়ের নাম" },
  { name: "photoURL", label: "Photo", type: "image", bn: "ছবি আপলোড" },
  { name: "jerseyNumber", label: "Jersey Number", type: "number", min: 0, placeholder: "7", bn: "জার্সি নম্বর" },
  { name: "battingStyle", label: "Batting Style", type: "select", options: BATTING_STYLES, bn: "ব্যাটিং স্টাইল" },
  { name: "bowlingStyle", label: "Bowling Style", type: "select", options: BOWLING_STYLES, bn: "বোলিং স্টাইল" },
  {
    name: "role", label: "Playing Role", type: "select",
    options: ["Batter", "Bowler", "All-rounder", "Wicket-keeper", "Wicket-keeper batter"],
    bn: "খেলার ভূমিকা",
  },
  {
    name: "teamId", label: "Team", type: "select", options: "teams", required: true,
    placeholder: "Assign to team…", bn: "দল নির্ধারণ",
  },
  { name: "info", label: "Notes", type: "textarea", placeholder: "Career highlights…", bn: "নোট" },
];

export default function PlayersPage() {
  return (
    <CrudPage
      collectionName="players"
      title="PLAYER" titleAccent="MANAGEMENT"
      bn="খেলোয়াড় তৈরি ও ব্যবস্থাপনা — ছবি, জার্সি নম্বর, স্টাইল, ভূমিকা"
      fields={fields}
      refs={{ teams: "teams" }}
      listRow={(d, refDocs) => {
        const team = (refDocs.teams || []).find((t) => t.id === d.teamId);
        return {
          title: d.name || "Unnamed",
          subtitle: [
            d.jerseyNumber != null && `#${d.jerseyNumber}`,
            d.role,
            team?.name,
          ].filter(Boolean).join(" · "),
          image: d.photoURL,
        };
      }}
    />
  );
}
