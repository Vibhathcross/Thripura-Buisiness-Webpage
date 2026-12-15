import { trusted } from "mongoose";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { escapeRegex } from "@/lib/admin/route-helpers";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel, WorkOrderModel } from "@/lib/db/models";
import {
  WORK_ORDER_PAYMENT_STATUSES,
  WORK_ORDER_STATUSES,
  serializeWorkOrder,
} from "@/lib/work-orders/schemas";

const VALID_STATUS_SET = new Set<string>(WORK_ORDER_STATUSES);
const VALID_PAYMENT_SET = new Set<string>(WORK_ORDER_PAYMENT_STATUSES);

export async function GET(request: Request) {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const statusParam = url.searchParams.get("status") ?? "";
  const paymentParam = url.searchParams.get("paymentStatus") ?? "";

  await connectDB();

  const filter: Record<string, unknown> = {};
  if (statusParam && VALID_STATUS_SET.has(statusParam)) {
    filter.status = { $eq: statusParam };
  }
  if (paymentParam && VALID_PAYMENT_SET.has(paymentParam)) {
    filter.paymentStatus = { $eq: paymentParam };
  }

  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), "i");
    const matchedUsers = await UserModel.find({
      $or: [{ name: safeRegex }, { email: safeRegex }],
    })
      .select("_id")
      .limit(100)
      .maxTimeMS(5000)
      .lean();
    const matchedIds = matchedUsers.map((u) => u._id);

    filter.$or = [
      { workNote: safeRegex },
      { "serviceTitle.en": safeRegex },
      { "serviceTitle.ml": safeRegex },
      ...(matchedIds.length > 0 ? [{ userId: trusted({ $in: matchedIds }) }] : []),
    ];
  }

  const orders = await WorkOrderModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(150)
    .maxTimeMS(5000)
    .lean();

  const userIds = Array.from(new Set(orders.map((o) => o.userId.toString())));
  const users =
    userIds.length > 0
      ? await UserModel.find({ _id: trusted({ $in: userIds }) })
          .select("_id name email")
          .maxTimeMS(5000)
          .lean()
      : [];
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return NextResponse.json({
    items: orders.map((order) => serializeWorkOrder(order, userMap.get(order.userId.toString()))),
  });
}
