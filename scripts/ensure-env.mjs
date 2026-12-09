import fs from "fs";
import path from "path";

const rootDir = process.cwd();
const envPath = path.join(rootDir, ".env");
const examplePath = path.join(rootDir, ".env.example");

if (!fs.existsSync(envPath)) {
  if (fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log("Created .env from .env.example");
  } else {
    fs.writeFileSync(
      envPath,
      'DATABASE_URL="file:./dev.db"\nAPP_TIMEZONE="UTC"\n',
      "utf8"
    );
    console.log("Created default .env");
  }
} else {
  console.log(".env already exists");
}
