#include "REAL.h"

#include "Misc/Paths.h"
#include "Modules/ModuleManager.h"

DEFINE_LOG_CATEGORY(LogREAL);
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, REAL, "REAL");

FString RealStudio::RepoRoot()
{
	return FPaths::ConvertRelativePathToFull(FPaths::Combine(FPaths::ProjectDir(), TEXT(".."), TEXT("..")));
}
