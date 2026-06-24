/** Express 4 does not forward async rejections to error middleware without this wrapper. */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
