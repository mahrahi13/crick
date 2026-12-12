import React from "react";
import CrudPage from "../../components/admin/CrudPage.jsx";

const fields = [
  { name: "name", label: "Team Name", required: true, placeholder: "Shyamol Sangha", bn: "দলের নাম" },
  { name: "shortName", label: "Short Name", placeholder: "SHY (3–4 letters)", bn: "সংক্ষিপ্ত নাম" },
  { name: "logoURL", label: "Team Logo", type: "image", bn: "লোগো আপলোড" },
  { name: "captain", label: "Captain", placeholder: "Player name", bn: "অধিনায়ক" },
  { name: "manager", label: "Manager", placeholder: "Manager name", bn: "ম্যানেজার" },
  { name: "homeVenue", label: "Home Venue", placeholder: "Village ground name", bn: "হোম ভেন্যু" },
  { name: "info", label: "Team Information", type: "textarea", placeholder: "Founded, village, achievements…", bn: "দলের তথ্য" },
];

export default function TeamsPage() {
  return (
    <CrudPage
      collectionName="teams"
      title="TEAM" titleAccent="MANAGEMENT"
      bn="দল তৈরি ও ব্যবস্থাপনা — লোগো, অধিনায়ক, ম্যানেজার"
      fields={fields}
      listRow={(d) => ({
        title: d.name || "Untitled",
        subtitle: [d.shortName, d.captain && `C: ${d.captain}`, d.homeVenue].filter(Boolean).join(" · "),
        image: d.logoURL,
      })}
    />
  );
}
