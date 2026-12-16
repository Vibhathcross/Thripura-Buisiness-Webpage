import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { checkApiReadRateLimit, checkWorkOrderRateLimit } from "@/lib/security/rate-limit";
import { connectDB } from "@/lib/db/mongoose";
import { ServiceModel, WorkOrderModel } from "@/lib/db/models";
import { createAndBroadcastMessage, getOrCreateCustomerConversation } from "@/lib/chat/service";
import { createWorkOrderSchema, serializeWorkOrder } from "@/lib/work-orders/schemas";

export async function GET() {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const readLimit = await checkApiReadRateLimit("work-orders-list", authResult.user.id);
  if (!readLimit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  await connectDB();
  const orders = await WorkOrderModel.find({ userId: authResult.user.id })
    .sort({ createdAt: -1 })
    .limit(100)
    .maxTimeMS(5000)
    .lean();

  return NextResponse.json({
    items: orders.map((order) => serializeWorkOrder(order)),
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const limit = await checkWorkOrderRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many work bookings submitted. Please wait a moment." },
      { status: 429 },
    );
  }

  const parsed = await parseSafeJsonBody(request, createWorkOrderSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const {
    serviceId,
    customServiceTitle,
    mobileNumber,
    workNote,
    copies,
    dueDate,
    paperOrFinish,
    attachments,
  } = parsed.data;
  await connectDB();

  let resolvedServiceId = null as string | null;
  let resolvedTitle = {
    en: customServiceTitle.trim() || "Custom Printing Job Request",
    ml: customServiceTitle.trim() || "കസ്റ്റം പ്രിന്റിംഗ് ജോലി അഭ്യർത്ഥന",
  };

  if (serviceId) {
    const service = await ServiceModel.findOne({ _id: serviceId, active: { $eq: true } })
      .select("_id title")
      .maxTimeMS(5000)
      .lean();

    if (!service) {
      return NextResponse.json({ error: "Service not found or inactive" }, { status: 404 });
    }
    resolvedServiceId = service._id.toString();
    resolvedTitle = {
      en: service.title?.en ?? "",
      ml: service.title?.ml ?? "",
    };
  }

  const created = await WorkOrderModel.create({
    userId: authResult.user.id,
    serviceId: resolvedServiceId,
    serviceTitle: resolvedTitle,
    mobileNumber,
    workNote,
    copies: typeof copies === "number" ? copies : null,
    dueDate: dueDate ? new Date(dueDate) : null,
    paperOrFinish: paperOrFinish ?? "",
    attachments,
    status: "submitted",
    paymentStatus: "unpaid",
    adminNote: "",
  });

  // Also record into the customer's private chat conversation so Admin sees real-time enquiry & audio/files
  const conv = await getOrCreateCustomerConversation(authResult.user.id);
  const serviceDisplay =
    authResult.user.preferredLanguage === "ml" && resolvedTitle.ml
      ? resolvedTitle.ml
      : resolvedTitle.en || "Custom Printing Job Request";
  const metaParts = [
    `Mobile: ${mobileNumber}`,
    typeof copies === "number" ? `Copies: ${copies}` : "",
    dueDate ? `Due Date: ${new Date(dueDate).toISOString().slice(0, 10)}` : "",
    paperOrFinish ? `Specs: ${paperOrFinish}` : "",
  ].filter(Boolean);

  const chatText = [
    `[Booked Work Order: ${serviceDisplay}]`,
    metaParts.length > 0 ? metaParts.join(" • ") : "",
    workNote,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);

  await createAndBroadcastMessage({
    conversation: conv,
    sender: authResult.user,
    senderRole: authResult.user.role === "admin" ? "user" : "user",
    text: chatText,
    attachments,
  });

  return NextResponse.json({ item: serializeWorkOrder(created) }, { status: 201 });
}
