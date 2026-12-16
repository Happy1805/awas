"use client";
import Portal from "../components/Portal"; import { ManageComplaints } from "../components/Complaints"; import NoticeBoard from "../components/Notices";
export default function Facility() { return <Portal role="FACILITY">{api => <><ManageComplaints api={api} /><NoticeBoard api={api} /></>}</Portal>; }
