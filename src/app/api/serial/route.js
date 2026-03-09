// =============================================================================
// 📡 SERIAL COMMUNICATION API  — /api/serial
// =============================================================================
// This file is the bridge between the Next.js frontend and the physical drone
// hardware. It manages a USB serial port connection to the microcontroller
// (e.g., Arduino, ESP32, Pixhawk) connected via USB on the ground station.
//
// ┌─────────────────────────────────────────────────────────────────────┐
// │             HARDWARE DEVELOPER SETUP GUIDE                          │
// │─────────────────────────────────────────────────────────────────────│
// │  STEP 1 → Connect your microcontroller via USB to this machine.     │
// │  STEP 2 → Find your port path:                                      │
// │           • macOS / Linux: /dev/cu.usbserial-XXXX or /dev/ttyUSB0  │
// │           • Windows: COM3, COM4, etc.                               │
// │  STEP 3 → Set the baud rate to match your firmware (default 115200) │
// │  STEP 4 → Ensure your firmware:                                     │
// │    • Sends GPS data formatted as:  GPS_LIVE:lat,lon\n               │
// │    • Listens for commands:                                           │
// │        "DROP"                      → trigger payload release        │
// │        "COORD:FROM:lat,lon:TO:lat,lon" → receive target coordinates │
// │    • Terminates each serial line with '\n' (newline)                │
// └─────────────────────────────────────────────────────────────────────┘
//
// DEPENDENCIES: serialport v13   (npm install serialport)
// DOCS:         https://serialport.io/docs
// =============================================================================

// NOTE: We use `global` to persist the serial port state across Next.js
// hot-reloads in development. In a normal Node.js server, a module-level
// variable would work too, but using global is safer for Next.js dev mode.
if (!global.serialState) {
  global.serialState = {
    port: null,   // Active SerialPort instance
    parser: null, // ReadlineParser piped from the port
  };
}


// =============================================================================
// POST /api/serial  →  OPEN the serial port
// =============================================================================
// Called by the frontend when the operator clicks "Open Port".
// Body: { path: string, baudRate: number }
//
// [HARDWARE DEV] If your device needs initialization commands to be sent
// right after the port opens (e.g., "INIT", "START", or firmware handshake),
// add them here after the port is confirmed open (see PLACEHOLDER below).
// =============================================================================
export async function POST(req) {
  const { path, baudRate } = await req.json();

  if (!path || !baudRate) {
    return new Response(JSON.stringify({ error: 'Port path and baud rate are required' }), { status: 400 });
  }

  const MAX_RETRIES = 5;
  const RETRY_DELAY_MS = 500; // 500ms between retries
  let attempts = 0;

  while (attempts < MAX_RETRIES) {
    try {
      // Dynamically import serialport so Next.js SSR build doesn't break.
      // serialport is a native Node.js module — it only runs server-side.
      const { SerialPort, ReadlineParser } = await import('serialport');

      // If a port is already open (e.g., reconnection attempt), close it first.
      if (global.serialState.port && global.serialState.port.isOpen) {
        await new Promise((resolve) => global.serialState.port.close(resolve));
      }

      const port = new SerialPort({ path, baudRate: Number(baudRate) });

      // Wait for the port to fully open before proceeding.
      await new Promise((resolve, reject) => {
        port.on('open', resolve);
        port.on('error', reject);
      });

      // Pipe a ReadlineParser so incoming data is split by newline ('\n').
      // This parser is reused across all GET requests — no re-piping needed.
      const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

      global.serialState.port = port;
      global.serialState.parser = parser;

      // -----------------------------------------------------------------------
      // [HARDWARE DEV PLACEHOLDER] — POST-OPEN INITIALIZATION
      // -----------------------------------------------------------------------
      // After the port opens, send any initialization command your firmware
      // expects. Examples:
      //
      //   port.write('INIT\n');       // simple start signal
      //   port.write('HELLO\n');      // custom firmware handshake
      //   port.write('SET_MODE:AUTO\n'); // switch drone to autonomous mode
      //
      // Uncomment and adapt the line below to your firmware's protocol:
      //
      // port.write('INIT\n');
      // -----------------------------------------------------------------------

      console.log(`[SERIAL] Port ${path} opened at ${baudRate} baud`);
      return new Response(JSON.stringify({ message: `Port ${path} opened successfully.` }), { status: 200 });

    } catch (error) {
      console.error(`[SERIAL] Attempt ${attempts + 1} failed to open ${path}:`, error.message);
      attempts++;
      if (attempts < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      } else {
        console.error(`[SERIAL] All ${MAX_RETRIES} attempts failed. Final error:`, error);
        return new Response(JSON.stringify({ error: error.message }), { status: 500 });
      }
    }
  }
}


// =============================================================================
// DELETE /api/serial  →  CLOSE the serial port
// =============================================================================
// Called when the operator clicks "Close Port".
// Cleanly closes the port and nulls the global state.
//
// [HARDWARE DEV] If your firmware needs a shutdown command before the port
// closes (e.g., "LAND", "DISARM", "SHUTDOWN"), send it here before closing.
// See PLACEHOLDER below.
// =============================================================================
export async function DELETE(req) {
  try {
    if (global.serialState.port && global.serialState.port.isOpen) {

      // -----------------------------------------------------------------------
      // [HARDWARE DEV PLACEHOLDER] — PRE-CLOSE SHUTDOWN COMMAND
      // -----------------------------------------------------------------------
      // Send a safe shutdown or landing command to the drone before
      // closing the port. This ensures the drone is not left in an
      // uncontrolled state when communication ends. Examples:
      //
      //   global.serialState.port.write('LAND\n');    // request soft landing
      //   global.serialState.port.write('DISARM\n'); // disarm motors
      //   global.serialState.port.write('ABORT\n');  // emergency abort
      //
      // Optionally add a small delay after writing to give firmware time to respond:
      //   await new Promise(resolve => setTimeout(resolve, 500));
      //
      // Uncomment and adapt below:
      //
      // global.serialState.port.write('LAND\n');
      // await new Promise(resolve => setTimeout(resolve, 500));
      // -----------------------------------------------------------------------

      await new Promise((resolve) => global.serialState.port.close(resolve));
      global.serialState.port = null;
      global.serialState.parser = null;

      console.log("[SERIAL] Port closed.");
      return new Response(JSON.stringify({ message: "Port closed successfully." }), { status: 200 });

    } else {
      return new Response(JSON.stringify({ message: "No serial port is currently open." }), { status: 200 });
    }
  } catch (error) {
    console.error("[SERIAL] Error closing port:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}


// =============================================================================
// PUT /api/serial  →  SEND a command TO the drone
// =============================================================================
// Called when the operator sends manual data, confirms coordinates, or
// triggers a payload drop.
// Body: { data: string }
//
// Expected command strings (defined by firmware protocol):
//   "DROP"                          → trigger payload release servo
//   "COORD:FROM:lat,lon:TO:lat,lon" → send delivery coordinates
//   Any custom string your firmware understands.
//
// [HARDWARE DEV] This is the primary command channel. Ensure your firmware's
// serial `loop()` reads incoming lines and switches on known commands.
// Add a newline '\n' at the end of your firmware's expected delimiter if needed.
// =============================================================================
export async function PUT(req) {
  const { data } = await req.json();

  if (!data) {
    return new Response(JSON.stringify({ error: 'Data to send is required' }), { status: 400 });
  }

  try {
    if (global.serialState.port && global.serialState.port.isOpen) {

      // -----------------------------------------------------------------------
      // [HARDWARE DEV PLACEHOLDER] — COMMAND TRANSFORMATION / ENCODING
      // -----------------------------------------------------------------------
      // If your firmware expects a specific command format, baud-encoded
      // packets, checksum bytes, or a terminator character, transform the
      // raw `data` string here before writing. Examples:
      //
      // Append newline terminator (required by most firmware UART readers):
      //   const commandToSend = data + '\n';
      //
      // Custom checksum encoding (XOR example):
      //   const checksum = [...data].reduce((acc, c) => acc ^ c.charCodeAt(0), 0);
      //   const commandToSend = `${data}*${checksum.toString(16).toUpperCase()}\n`;
      //
      // MAVLink packet framing (if using MAVLink protocol):
      //   const packet = encodeMavlinkPacket(data); // implement your encoder
      //   global.serialState.port.write(packet);
      //
      // Default (plain UTF-8 string, no transformation):
      global.serialState.port.write(data);
      // -----------------------------------------------------------------------

      console.log(`[SERIAL] Sent: ${data}`);
      return new Response(JSON.stringify({ message: `Data '${data}' sent successfully.` }), { status: 200 });

    } else {
      return new Response(JSON.stringify({ error: 'No serial port is currently open.' }), { status: 400 });
    }
  } catch (error) {
    console.error("[SERIAL] Error sending data:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}


// =============================================================================
// GET /api/serial  →  READ one line of incoming serial data from the drone
// =============================================================================
// Polled by the frontend every 3 seconds when the port is open.
// Uses ReadlineParser set up during POST, so no re-piping happens here.
// Waits up to 3 seconds for a data line; returns empty string on timeout.
//
// Expected incoming formats from drone firmware:
//   "GPS_LIVE:lat,lon"  → live GPS coordinates
//   "STATUS:ARMED"      → drone status updates      [see PLACEHOLDER]
//   "BATTERY:78"        → telemetry data            [see PLACEHOLDER]
//   "ACK:DROP"          → acknowledgement of drop   [see PLACEHOLDER]
//
// [HARDWARE DEV] Your firmware should Serial.println() one line at a time.
// The '\n' delimiter is what splits each message. Keep messages short and
// terminated with newline for clean parsing.
// =============================================================================
export async function GET() {
  try {
    if (global.serialState.port && global.serialState.port.isOpen && global.serialState.parser) {

      // Uses `.once()` so we add only 1 listener per request, not accumulating
      // listeners on every poll — preventing the EventEmitter memory leak.
      let data = await new Promise((resolve) => {
        global.serialState.parser.once('data', (line) => {
          resolve(line.trim()); // trim whitespace / carriage returns
        });

        // 3-second timeout prevents the server handler from hanging forever
        // if the drone stops transmitting (powered off, antenna issue, etc.)
        setTimeout(() => resolve(null), 3000);
      });

      if (data) {
        // -------------------------------------------------------------------
        // [HARDWARE DEV PLACEHOLDER] — INCOMING MESSAGE ROUTING
        // -------------------------------------------------------------------
        // If your firmware sends multiple types of messages beyond GPS, you
        // can parse and route them here before returning to the frontend.
        // The frontend currently handles "GPS_LIVE:lat,lon" natively.
        //
        // Examples of additional frames you can handle:
        //
        // if (data.startsWith("STATUS:")) {
        //   // e.g., "STATUS:ARMED", "STATUS:DISARMED", "STATUS:IN_FLIGHT"
        //   console.log("[SERIAL] Drone status:", data);
        //   // You could store this in global.serialState.status = data;
        //   // and expose it via a separate GET /api/status endpoint.
        // }
        //
        // if (data.startsWith("BATTERY:")) {
        //   // e.g., "BATTERY:85" (percentage)
        //   const level = parseInt(data.split(":")[1]);
        //   global.serialState.batteryLevel = level;
        //   console.log(`[SERIAL] Battery: ${level}%`);
        // }
        //
        // if (data.startsWith("ACK:")) {
        //   // e.g., "ACK:DROP", "ACK:COORD"  (firmware confirming receipt)
        //   console.log("[SERIAL] Firmware ACK:", data);
        // }
        //
        // if (data.startsWith("ALT:")) {
        //   // e.g., "ALT:32.5" (altitude in metres from barometer/LiDAR)
        //   global.serialState.currentAltitude = parseFloat(data.split(":")[1]);
        // }
        //
        // if (data.startsWith("ERR:")) {
        //   // e.g., "ERR:GPS_LOST", "ERR:MOTOR_FAULT"
        //   console.error("[SERIAL] Firmware error:", data);
        // }
        //
        // The parsed `data` string is returned to the frontend as-is.
        // The frontend's handleReadSerialData() function will process it further.
        // -------------------------------------------------------------------

        return new Response(JSON.stringify({ data }), { status: 200 });
      } else {
        // Timeout — no data received within 3s. Frontend silently ignores this.
        return new Response(JSON.stringify({ data: '' }), { status: 200 });
      }

    } else {
      return new Response(JSON.stringify({ error: "No serial port is currently open." }), { status: 400 });
    }
  } catch (error) {
    console.error("[SERIAL] Error reading from port:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}
