export const sendResponse = (res, statusCode, data, message = "Success") => {
  const response = {
    success: statusCode < 400,
    message,
    timestamp: new Date().toISOString(),
  }

  if (data !== null && data !== undefined) {
    response.data = data
  }

  // Ensure no caching headers
  res.set({
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    Pragma: "no-cache",
    Expires: "0",
    "Surrogate-Control": "no-store",
  })

  res.status(statusCode).json(response)
}
