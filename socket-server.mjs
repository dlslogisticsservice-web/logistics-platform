import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Adjust for production
    methods: ["GET", "POST"]
  }
});

// A temporary in-memory store for driver live locations
const driverLocations = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Driver emits their location
  socket.on('driver-location-update', (data) => {
    // data: { driverId, lat, lng, trackingId }
    driverLocations.set(data.driverId, data);
    
    // Broadcast live location to any client watching this specific driver
    io.emit(`location-update-${data.driverId}`, data);
    
    // Also broadcast to the global map admin view
    io.emit('admin-global-location-update', data);
  });

  // Client requests initial known status
  socket.on('request-driver-status', (driverId) => {
     const loc = driverLocations.get(driverId);
     if (loc) {
        socket.emit(`location-update-${driverId}`, loc);
     }
  });

  // Global Admin pulls all active driver pings
  socket.on('request-all-locations', () => {
     socket.emit('all-active-locations', Array.from(driverLocations.values()));
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`🚀 Dedicated Socket.IO Server running on port ${PORT}`);
});
