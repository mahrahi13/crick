import React from "react";
import CrudPage from "../../components/admin/CrudPage.jsx";

const fields = [
  { name: "name", label: "Tournament Name", required: true, placeholder: "Nabinagar Premier League", bn: "টুর্নামেন্টের নাম" },
  {
    name: "format", label: "Format", type: "select", required: true,
    options: [
      { value: "league", label: "League (round robin)" },
      { value: "knockout", label: "Knockout" },
      { value: "custom", label: "Custom village format" },
    ],
    bn: "ফরম্যাট",
  },
  { name: "startDate", label: "Start Date", type: "date", required: true },
  { name: "endDate", label: "End Date", type: "date", required: true },
  { name: "logoURL", label: "Tournament Logo", type: "image", bn: "লোগো আপলোড" },
  { name: "bannerURL", label: "Banner", type: "image", bn: "ব্যানার আপলোড" },
  {
    name: "status", label: "Status", type: "select",
    options: [
      { value: "upcoming", label: "Upcoming" },
      { value: "ongoing", label: "Ongoing" },
      { value: "completed", label: "Completed" },
    ],
  },
  { name: "info", label: "Information", type: "textarea", placeholder: "Organizer, prize money, rules…", bn: "টুর্নামেন্ট তথ্য" },
];

export default function TournamentsPage() {
  return (
    <CrudPage
      collectionName="tournaments"
      title="TOURNAMENT" titleAccent="MANAGEMENT"
      bn="টুর্নামেন্ট তৈরি ও ব্যবস্থাপনা — লিগ, নকআউট বা কাস্টম ফরম্যাট"
      fields={fields}
      listRow={(d) => ({
        title: d.name || "Untitled",
        subtitle: `${d.format || "?"} · ${d.startDate || "?"} → ${d.endDate || "?"}${d.status ? ` · ${d.status}` : ""}`,
        image: d.logoURL,
      })}
    />
  );
}
