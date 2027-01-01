"use server";

import { z } from "zod";
import { schemas } from "@/lib/schemas";
import { asAdmin, check } from "../result";

const uuid = z.uuid();

export async function updateChangeRequest(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.requestUpdate.parse(input);
    check(await supabase.rpc("update_change_request", { p_request: uuid.parse(id), p_status: v.status, p_message: v.message }));
    return { ok: true, message: "Request updated" };
  });
}
export async function replyTicket(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.rpc("reply_ticket", { p_ticket: uuid.parse(id), p_body: schemas.ticketReply.parse(input).body }));
    return { ok: true, message: "Reply sent" };
  });
}
export async function updateTicket(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.ticketUpdate.parse(input);
    check(await supabase.rpc("update_ticket", { p_ticket: uuid.parse(id), p_status: v.status, p_priority: v.priority }));
    return { ok: true, message: "Ticket updated" };
  });
}
export async function markNotificationsRead() {
  return asAdmin(async ({ supabase }) => void check(await supabase.rpc("mark_notifications_read")));
}
