// Restrict a route to specific roles.
// Must run after `protect`, which puts the user on req.user.
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no user found",
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden, you do not have access to this route",
      });
    }

    next();
  };
};

module.exports = authorize;
