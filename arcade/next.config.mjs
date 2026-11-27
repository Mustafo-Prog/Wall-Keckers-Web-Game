export default {
  reactStrictMode: true,
  devIndicators: false,
  ...(process.env.ARCADE_EXPORT === "1" ? {output:"export"} : {})
};
