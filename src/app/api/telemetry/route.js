// SSE Endpoint for Live Drone Telemetry
// This replaces the clunky 3-second setInterval polling with real-time push.

export async function GET(req) {
    // Set headers for Server-Sent Events (SSE)
    const headers = {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    };

    if (!global.serialState || !global.serialState.port || !global.serialState.port.isOpen) {
        if (!global.serialState) return new Response("Serial system inactive", { status: 503 });
    }

    // Create stream
    const responseStream = new ReadableStream({
        start(controller) {
            const encoder = new TextEncoder();

            // Ping keepalive every 15 seconds so browser doesn't close connection
            const keepAlive = setInterval(() => {
                controller.enqueue(encoder.encode(`:keepalive\n\n`));
            }, 15000);

            // Define listener for newly arriving serial data
            const onData = (line) => {
                const cleanLine = line.trim();
                if (cleanLine) {
                    // Send the raw line as SSE payload
                    controller.enqueue(encoder.encode(`data: ${cleanLine}\n\n`));
                }
            };

            // Ensure parser exists before binding
            if (global.serialState && global.serialState.parser) {
                // We use `.on('data')` instead of `.once()`, so we keep listening!
                global.serialState.parser.on('data', onData);
            } else {
                // Automatically send a close event if port isn't open
                controller.enqueue(encoder.encode(`event: close\ndata: port-closed\n\n`));
                clearInterval(keepAlive);
                controller.close();
                return;
            }

            // Cleanup when the client closes the connection
            req.signal.addEventListener('abort', () => {
                clearInterval(keepAlive);
                if (global.serialState && global.serialState.parser) {
                    global.serialState.parser.removeListener('data', onData);
                }
                try { controller.close(); } catch { }
            });
        }
    });

    return new Response(responseStream, { headers });
}
