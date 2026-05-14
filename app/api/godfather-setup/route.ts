import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb";
import User from "@/models/User";
import bcrypt from "bcryptjs";

export async function GET() {
  await connectToDatabase();

  try {
    // Check if maestro exists
    let maestro = await User.findOne({ username: "maestro" });

    if (!maestro) {
      const hashedPassword = await bcrypt.hash("Godfather2026", 10);
      maestro = await User.create({
        username: "maestro",
        password: hashedPassword,
        role: "admin"
      });
      console.log("✅ [MAESTRO-SETUP] Admin user created: maestro");
    } else {
      console.log("ℹ️ [MAESTRO-SETUP] Admin user 'maestro' already exists.");
    }

    return NextResponse.json({
      status: "success",
      message: "The Maestro protocol is active.",
      username: "maestro",
      password: "Godfather2026 (hashed in DB)",
      role: "admin"
    });
  } catch (error: any) {
    console.error("❌ [MAESTRO-SETUP] Setup failed:", error);
    return NextResponse.json({
      status: "error",
      message: error.message
    }, { status: 500 });
  }
}
