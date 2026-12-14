#pragma once

#include "CoreMinimal.h"

DECLARE_LOG_CATEGORY_EXTERN(LogREAL, Log, All);

namespace RealStudio
{
	/** Absolute path of the studio repo root (two levels above the .uproject). Shared data and test vectors live there. */
	REAL_API FString RepoRoot();
}
