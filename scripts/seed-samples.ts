import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db/mongoose";
import { EventModel, OfferModel, ServiceModel } from "../src/lib/db/models";
import { detectImageMime, uploadImageToCloudinary } from "../src/lib/media/cloudinary";

function loadLocalEnv(): void {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (fs.existsSync(filePath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(filePath);
    }
  }
}

async function uploadLocalImage(relativePath: string, folder: "services" | "offers" | "events") {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const bytes = fs.readFileSync(fullPath);
  const mime = detectImageMime(new Uint8Array(bytes));
  if (!mime) {
    throw new Error(`Unsupported or invalid image file: ${relativePath}`);
  }
  return uploadImageToCloudinary(bytes, mime, folder);
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return copy;
}

async function seedSamples(): Promise<void> {
  loadLocalEnv();
  const force = process.argv.includes("--force");

  await connectDB();
  const now = new Date();

  const [existingServices, existingOffers, existingEvents] = await Promise.all([
    ServiceModel.countDocuments(),
    OfferModel.countDocuments(),
    EventModel.countDocuments(),
  ]);

  if (existingServices === 0 || force) {
    const samples = [
      {
        title: {
          en: "Multicolor Offset Printing",
          ml: "മൾട്ടികളർ ഓഫ്‌സെറ്റ് പ്രിന്റിംഗ്",
        },
        description: {
          en: "High-speed 4-color offset printing for brochures, books, bill books, letterheads, and high-volume commercial print runs with crisp CMYK color accuracy.",
          ml: "ബ്രോഷറുകൾ, പുസ്തകങ്ങൾ, ബിൽ ബുക്കുകൾ, ലെറ്റർഹെഡുകൾ, വാണിജ്യ അച്ചടികൾ എന്നിവയ്ക്ക് കൃത്യമായ CMYK നിറങ്ങളോടെ വേഗമേറിയ 4-കളർ ഓഫ്‌സെറ്റ് പ്രിന്റിംഗ്.",
        },
        imageFile: "public/images/showcase-offset.jpg",
        order: 1,
      },
      {
        title: {
          en: "Wedding Cards & Luxury Invitations",
          ml: "വിവാഹ ക്ഷണക്കത്തുകളും പ്രീമിയം കാർഡുകളും",
        },
        description: {
          en: "Custom-crafted wedding invitation suites, gold foil stamping, textured papers, laser die-cuts, and matching envelopes designed for memorable occasions.",
          ml: "ഗോൾഡ് ഫോയിൽ സ്റ്റാമ്പിംഗ്, ലേസർ കട്ട് ഡിസൈനുകൾ, ടെക്സ്ചർ പേപ്പറുകൾ, ആകർഷകമായ എൻവലപ്പുകൾ എന്നിവയോടു കൂടിയ കസ്റ്റം വിവാഹ ക്ഷണക്കത്തുകൾ.",
        },
        imageFile: "public/images/showcase-cards.jpg",
        order: 2,
      },
      {
        title: {
          en: "Custom Packaging & Die-Cut Boxes",
          ml: "കസ്റ്റം പാക്കേജിംഗും ഡൈ-കട്ട് ബോക്സുകളും",
        },
        description: {
          en: "Brand packaging cartons, food & bakery boxes, boutique paper bags, sticker labels, and matte or gloss lamination built for retail presentation.",
          ml: "പ്രൊഡക്റ്റ് ബോക്സുകൾ, ബേക്കറി പാക്കേജിംഗ്, ക്യാരി ബാഗുകൾ, സ്റ്റിക്കർ ലേബലുകൾ എന്നിവ മാറ്റ്/ഗ്ലോസ് ലാമിനേഷനോടെ നിർമ്മിച്ചു നൽകുന്നു.",
        },
        imageFile: "public/images/showcase-packaging.jpg",
        order: 3,
      },
      {
        title: {
          en: "Brochures, Catalogs & Posters",
          ml: "ബ്രോഷറുകൾ, കാറ്റലോഗുകൾ & പോസ്റ്ററുകൾ",
        },
        description: {
          en: "Sharp tri-fold brochures, multi-page company product catalogs, flyers, and event posters printed on art card and silk-coated stocks.",
          ml: "ആർട്ട് പേപ്പറിലും മാറ്റ് പേപ്പറിലും മികച്ച ഫിനിഷോടെ ട്രൈ-ഫോൾഡ് ബ്രോഷറുകൾ, കമ്പനി കാറ്റലോഗുകൾ, ഫ്ലയറുകൾ, പോസ്റ്ററുകൾ.",
        },
        imageFile: "public/images/sample-brochures.jpg",
        order: 4,
      },
    ];

    for (const item of samples) {
      const uploaded = await uploadLocalImage(item.imageFile, "services");
      await ServiceModel.create({
        title: item.title,
        description: item.description,
        imageUrl: uploaded.secureUrl,
        cloudinaryPublicId: uploaded.publicId,
        order: item.order,
        active: true,
      });
    }
    console.log(`Seeded ${samples.length} sample services.`);
  } else {
    console.log(`Skipped services (${existingServices} already exist).`);
  }

  if (existingOffers === 0 || force) {
    const samples = [
      {
        title: {
          en: "15% Off Bulk Flyers & Brochures",
          ml: "ബൾക്ക് ഫ്ലയറുകൾക്കും ബ്രോഷറുകൾക്കും 15% കിഴിവ്",
        },
        description: {
          en: "Save 15% on commercial runs of 2,000+ multicolor flyers or tri-fold brochures, including complimentary matte or gloss lamination setup.",
          ml: "2,000-ലധികം മൾട്ടികളർ ഫ്ലയറുകളോ ബ്രോഷറുകളോ ഓർഡർ ചെയ്യുമ്പോൾ 15% പ്രത്യേക കിഴിവും സൗജന്യ ലാമിനേഷൻ സെറ്റപ്പും നേടൂ.",
        },
        imageFile: "public/images/sample-offers.jpg",
        startDate: now,
        endDate: addDays(now, 60),
        order: 1,
      },
      {
        title: {
          en: "Wedding Invitation Combo Savings",
          ml: "വെഡ്ഡിംഗ് കാർഡ് കോംബോ ഓഫർ",
        },
        description: {
          en: "Order 300+ custom wedding cards and receive matching envelope seals and digital invitation artwork with zero plate setup surcharge.",
          ml: "300-ലധികം വിവാഹ ക്ഷണക്കത്തുകൾ ഓർഡർ ചെയ്യുമ്പോൾ അനുയോജ്യമായ എൻവലപ്പ് സീലുകളും ഡിജിറ്റൽ കാർഡും അധിക പ്ലേറ്റ് നിരക്കില്ലാതെ ലഭിക്കും.",
        },
        imageFile: "public/images/showcase-cards.jpg",
        startDate: now,
        endDate: addDays(now, 90),
        order: 2,
      },
    ];

    for (const item of samples) {
      const uploaded = await uploadLocalImage(item.imageFile, "offers");
      await OfferModel.create({
        title: item.title,
        description: item.description,
        imageUrl: uploaded.secureUrl,
        cloudinaryPublicId: uploaded.publicId,
        startDate: item.startDate,
        endDate: item.endDate,
        active: true,
        order: item.order,
      });
    }
    console.log(`Seeded ${samples.length} sample offers.`);
  } else {
    console.log(`Skipped offers (${existingOffers} already exist).`);
  }

  if (existingEvents === 0 || force) {
    const samples = [
      {
        title: {
          en: "Paper Swatch & Finishing Open House",
          ml: "പേപ്പർ സാമ്പിൾ & പ്രിന്റ് ഫിനിഷിംഗ് പ്രദർശനം",
        },
        description: {
          en: "Explore over 80 imported paper stocks, foil-stamping samples, and die-cut packaging prototypes directly with our printing specialists.",
          ml: "80-ലധികം പ്രീമിയം പേപ്പർ തരങ്ങളും ഫോയിൽ സ്റ്റാമ്പിംഗ്, പാക്കേജിംഗ് സാമ്പിളുകളും നേരിട്ട് കണ്ട് തിരഞ്ഞെടുക്കാൻ ഞങ്ങളുടെ സ്റ്റുഡിയോ സന്ദർശിക്കൂ.",
        },
        venue: {
          en: "Thripura Offsets Studio",
          ml: "ത്രിപുര ഓഫ്‌സെറ്റ്സ് പ്രിന്റിംഗ് സ്റ്റുഡിയോ",
        },
        eventDate: addDays(now, 14),
        imageFile: "public/images/sample-expo.jpg",
        order: 1,
      },
      {
        title: {
          en: "Annual Calendar & Packaging Pre-Booking",
          ml: "വാർഷിക കലണ്ടർ & പാക്കേജിംഗ് പ്രീ-ബുക്കിംഗ് ക്യാമ്പ്",
        },
        description: {
          en: "Reserve early-bird production slots for custom wall calendars, office diaries, and festive gift cartons with dedicated press priority.",
          ml: "ബിസിനസ്സുകൾക്കും സ്ഥാപനങ്ങൾക്കുമായി വാർഷിക കലണ്ടറുകൾ, ഡയറികൾ, ഗിഫ്റ്റ് ബോക്സുകൾ എന്നിവയ്ക്കുള്ള മുൻകൂർ പ്രിന്റിംഗ് സ്ലോട്ട് ബുക്കിംഗ്.",
        },
        venue: {
          en: "Thripura Offsets Counter & Online Chat",
          ml: "ത്രിപുര ഓഫ്‌സെറ്റ്സ് ഓഫീസ് & ഓൺലൈൻ ചാറ്റ്",
        },
        eventDate: addDays(now, 30),
        imageFile: "public/images/showcase-packaging.jpg",
        order: 2,
      },
    ];

    for (const item of samples) {
      const uploaded = await uploadLocalImage(item.imageFile, "events");
      await EventModel.create({
        title: item.title,
        description: item.description,
        venue: item.venue,
        eventDate: item.eventDate,
        imageUrl: uploaded.secureUrl,
        cloudinaryPublicId: uploaded.publicId,
        active: true,
        order: item.order,
      });
    }
    console.log(`Seeded ${samples.length} sample events.`);
  } else {
    console.log(`Skipped events (${existingEvents} already exist).`);
  }

  await mongoose.disconnect();
}

seedSamples().catch((err) => {
  console.error("Failed to seed sample content:", err);
  process.exit(1);
});
