export default {
  output: "export",
  env: {
    NEXT_PUBLIC_JUDGE:
      process.env.VERCEL_ENV || process.env.JUDGE_BUILD ? "1" : "0",
  },
  devIndicators: false,
  experimental: { cpus: 2 },
};
