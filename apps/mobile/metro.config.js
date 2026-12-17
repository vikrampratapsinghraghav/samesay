// Metro for a pnpm workspace. React, React Native and the query/Supabase clients must be ONE copy:
// packages/core resolves its own dev copies otherwise, and two Reacts break hooks.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const SINGLETONS = ["react", "react-native", "@tanstack/react-query", "@supabase/supabase-js"];

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const singleton = SINGLETONS.find(
    (name) => moduleName === name || moduleName.startsWith(`${name}/`),
  );
  const next = defaultResolve ?? context.resolveRequest;
  if (singleton) {
    return next(
      { ...context, originModulePath: path.join(__dirname, "package.json") },
      moduleName,
      platform,
    );
  }
  return next(context, moduleName, platform);
};

module.exports = config;
