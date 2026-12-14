using UnrealBuildTool;

public class REAL : ModuleRules
{
	public REAL(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		// Warnings are errors in studio code: the "no new warnings" gate depends on it.
		ShadowVariableWarningLevel = WarningLevel.Error;
		UnsafeTypeCastWarningLevel = WarningLevel.Error;
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput", "Json", "JsonUtilities" });
		PrivateDependencyModuleNames.AddRange(new string[] { "Projects" });
	}
}
