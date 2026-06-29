const fs = require('fs')
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

const localNodeModules = path.resolve(__dirname, 'node_modules')
const rootNodeModules = path.resolve(__dirname, '..', 'node_modules')

const pickModulePath = (name) => {
	const localPath = path.join(localNodeModules, name)
	if (fs.existsSync(localPath)) {
		return localPath
	}
	return path.join(rootNodeModules, name)
}

config.resolver.sourceExts = Array.from(new Set([...(config.resolver.sourceExts || []), 'ts', 'tsx']))
config.resolver.nodeModulesPaths = [localNodeModules, rootNodeModules]
config.resolver.disableHierarchicalLookup = true
config.resolver.extraNodeModules = {
	...(config.resolver.extraNodeModules || {}),
	expo: pickModulePath('expo'),
	'expo-constants': pickModulePath('expo-constants'),
	'expo-modules-core': pickModulePath('expo-modules-core'),
}

module.exports = config
