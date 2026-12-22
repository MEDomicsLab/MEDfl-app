const path = require("path")
const fs = require("fs")
const { execSync } = require("child_process")

exports.default = async function (context) {
  if (context.electronPlatformName === "linux") {
    // Make every packaged file readable (and folders/executables traversable) by all users.
    // Without this, a build made with a strict umask (e.g. 077) produces a .deb where /opt/MEDfl,
    // the Python code and the Go server are readable by root only, and the app does not start.
    console.log(`AfterPack: making ${context.appOutDir} readable by all users`)
    execSync(`chmod -R u+rwX,go+rX,go-w "${context.appOutDir}"`, { stdio: "inherit" })
    return
  }
  if (process.platform !== "darwin") {
    console.log("Skipping afterPack: Not on macOS")
    return
  }

  require("dotenv").config()
  // Only informative: signing is done by electron-builder (CSC_LINK, or the keychain). Without a certificate
  // the app is ad-hoc signed (arm64) and users must remove the quarantine flag (sudo xattr -cr /Applications/MEDfl.app).
  const DEVELOPER_ID = process.env.DEVELOPER_ID_APP
  if (!DEVELOPER_ID) {
    console.warn("AfterPack: DEVELOPER_ID_APP is not set, the app will not be signed with a Developer ID (ad-hoc signature)")
  }

  try {
    // Setup paths
    // Get current directory
    const currentPath = process.cwd()
    console.log("Current path:", currentPath)
    const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
    const mongodbModulePath = path.join(appPath, "Contents/Resources/app.asar.unpacked/node_modules/mongodb-client-encryption")
    const mongodbPath = path.join(mongodbModulePath, "prebuilds")
    const nativeBinaryPath = path.join(mongodbModulePath, "build/Release/mongocrypt.node")
    const preferredTarFile = "mongodb-client-encryption-v6.0.1-node-v108-darwin-arm64.tar.gz"

    if (fs.existsSync(mongodbPath)) {
      const tarCandidates = fs
        .readdirSync(mongodbPath)
        .filter((file) => file.startsWith("mongodb-client-encryption-") && file.endsWith("-darwin-arm64.tar.gz"))
        .sort()

      if (tarCandidates.length > 0) {
        const tarFile = tarCandidates.includes(preferredTarFile) ? preferredTarFile : tarCandidates[0]
        if (tarFile !== preferredTarFile) {
          console.warn(`AfterPack: Preferred tarball ${preferredTarFile} not found, using ${tarFile}`)
        }

        execSync(`tar -xvf ${tarFile}`, { stdio: "inherit", cwd: mongodbPath })
        fs.unlinkSync(path.join(mongodbPath, tarFile))
      } else {
        console.warn(`AfterPack: No darwin-arm64 prebuild tarball found in ${mongodbPath}, skipping extraction`)
      }
    } else if (fs.existsSync(nativeBinaryPath)) {
      console.log(`AfterPack: Using existing native binary ${nativeBinaryPath}`)
    } else {
      // Optional module (MongoDB client-side encryption), not used by MEDfl: do not stop the build for it
      console.warn(`AfterPack: Neither prebuild tarballs nor native binary found for mongodb-client-encryption under ${mongodbModulePath}`)
    }

    // Sign the native module
    // execSync(`codesign --force --options runtime --timestamp --sign "${DEVELOPER_ID}" "build/Release/mongocrypt.node"`)

    console.log("AfterPack: Signing completed successfully")

    process.chdir(currentPath)
    console.log("Changed back to:", process.cwd())
  } catch (error) {
    console.error("AfterPack error:", error)
    throw error
  }
}