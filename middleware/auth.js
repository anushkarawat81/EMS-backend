import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization; // 

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Unauthorized",
      });
    }

    const token = authHeader.split(" ")[1]; 

    const decoded = jwt.verify(token, process.env.JWT_SECRET); 

    req.session = decoded; // (better: req.user, but this also works)

    next();
  } catch (error) {
    console.log("JWT ERROR:", error.message); 
    return res.status(401).json({
      error: "Unauthorized",
    });
  }
};

export const protectAdmin = (req, res, next) => {
  if (req?.session?.role !== "ADMIN") {
    return res.status(403).json({
      error: "Admin access required",
    });
  }
  next();
};
